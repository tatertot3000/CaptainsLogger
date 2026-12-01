import { useState, useEffect, useRef, useCallback } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation, Position } from '@capacitor/geolocation';
import type { BackgroundGeolocationPlugin, Location } from '@capacitor-community/background-geolocation';
import type { ActiveAutoLeg, GpsFix, GpsPollingProfile } from '../types';
import {
  haversineDistanceNmExact,
  haversineDistanceMeters,
  calculateTrackDistanceNm,
  mpsToKnots,
  isGpsJitter,
  getGpsProfileConfig,
} from '../utils/geo';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

const STORAGE_KEY = 'captains_logger_active_autoleg_v1';
const GPS_PROFILE_STORAGE_KEY = 'captains_logger_gps_profile_v1';
const MAX_BREADCRUMB_POINTS = 2000;

export type GpsTrackingStatus =
  | 'idle'
  | 'tracking'
  | 'paused'
  | 'error'
  | 'permission-denied';

export interface CompletedLegSummary {
  departureTime: string;
  arrivalTime: string;
  distanceNm: number;
  departureCoordinates?: { lat: number; lon: number };
  arrivalCoordinates?: { lat: number; lon: number };
  maxSpeedKts?: number;
  avgSpeedKts?: number;
  elapsedSeconds: number;
  trackPoints?: GpsFix[];
}

function loadSavedAutoLeg(): ActiveAutoLeg | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved) as ActiveAutoLeg;
    }
  } catch (e) {
    console.warn('Failed to parse active autoleg from localStorage:', e);
  }
  return null;
}

export function useGpsAutoLeg(
  initialProfile?: GpsPollingProfile,
  onProfileChange?: (profile: GpsPollingProfile) => void
) {
  const [gpsProfile, setGpsProfileState] = useState<GpsPollingProfile>(() => {
    if (initialProfile) return initialProfile;
    try {
      const saved = localStorage.getItem(GPS_PROFILE_STORAGE_KEY) as GpsPollingProfile;
      if (saved && ['high', 'balanced', 'cruising', 'offshore', 'ocean'].includes(saved)) {
        return saved;
      }
    } catch {}
    return 'cruising';
  });
  const gpsProfileRef = useRef<GpsPollingProfile>(gpsProfile);
  gpsProfileRef.current = gpsProfile;

  const setGpsProfile = useCallback(
    (profile: GpsPollingProfile) => {
      setGpsProfileState(profile);
      gpsProfileRef.current = profile;
      try {
        localStorage.setItem(GPS_PROFILE_STORAGE_KEY, profile);
      } catch {}
      onProfileChange?.(profile);
    },
    [onProfileChange]
  );

  useEffect(() => {
    if (initialProfile && initialProfile !== gpsProfile) {
      setGpsProfileState(initialProfile);
      gpsProfileRef.current = initialProfile;
    }
  }, [initialProfile]);
  const [activeLeg, setActiveLeg] = useState<ActiveAutoLeg | null>(() => loadSavedAutoLeg());

  const [currentFix, setCurrentFix] = useState<GpsFix | null>(null);
  const [trackingStatus, setTrackingStatus] = useState<GpsTrackingStatus>(() =>
    activeLeg ? (activeLeg.isPaused ? 'paused' : 'tracking') : 'idle'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isAnchorWatchActive, setIsAnchorWatchActive] = useState(() => {
    try {
      const raw = localStorage.getItem('captains_logger_anchor_watch_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return Boolean(parsed && parsed.isArmed);
      }
    } catch {}
    return false;
  });
  const isAnchorWatchActiveRef = useRef(isAnchorWatchActive);
  isAnchorWatchActiveRef.current = isAnchorWatchActive;

  const backgroundWatcherIdRef = useRef<string | null>(null);
  const foregroundWatchIdRef = useRef<string | number | null>(null);
  const wakeLockRef = useRef<any>(null);
  const activeLegRef = useRef<ActiveAutoLeg | null>(activeLeg);
  const lastTrackedPosRef = useRef<{ lat: number; lon: number; speedKts?: number } | null>(
    activeLeg && activeLeg.fixes.length > 0
      ? {
          lat: activeLeg.fixes[activeLeg.fixes.length - 1].lat,
          lon: activeLeg.fixes[activeLeg.fixes.length - 1].lon,
          speedKts: activeLeg.fixes[activeLeg.fixes.length - 1].speedKts,
        }
      : null
  );
  const lastPersistedCentiNmRef = useRef<number>(
    activeLeg ? Math.round((activeLeg.distanceNm || 0) * 100) : 0
  );

  // Synchronize activeLegRef when activeLeg changes from initial load or external reset
  useEffect(() => {
    if (activeLeg) {
      if (!activeLegRef.current || activeLegRef.current.startTime !== activeLeg.startTime) {
        activeLegRef.current = activeLeg;
        lastPersistedCentiNmRef.current = Math.round((activeLeg.distanceNm || 0) * 100);
      } else if (
        activeLeg.fixes.length >= activeLegRef.current.fixes.length &&
        activeLeg.distanceNm >= activeLegRef.current.distanceNm
      ) {
        activeLegRef.current = activeLeg;
      }
    } else {
      activeLegRef.current = null;
      lastTrackedPosRef.current = null;
      lastPersistedCentiNmRef.current = 0;
    }
  }, [activeLeg]);

  // Persist active leg to localStorage
  const persistActiveLeg = useCallback((leg: ActiveAutoLeg | null) => {
    try {
      if (leg) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(leg));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.warn('Failed to save autoleg to localStorage:', e);
    }
  }, []);

  // Screen Wake Lock API management
  const requestWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator && (navigator as any).wakeLock) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        setIsWakeLockActive(true);
        wakeLockRef.current.addEventListener('release', () => {
          setIsWakeLockActive(false);
        });
      }
    } catch (err) {
      console.debug('Wake lock request failed or unsupported:', err);
      setIsWakeLockActive(false);
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      try {
        wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
      setIsWakeLockActive(false);
    }
  }, []);

  // Re-acquire wake lock if tab becomes visible again while tracking
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        activeLegRef.current &&
        !activeLegRef.current.isPaused
      ) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [requestWakeLock]);

  // Compute live elapsed time tick (only ticks while active and unpaused)
  const hasActiveLeg = Boolean(activeLeg);
  const isLegPaused = Boolean(activeLeg?.isPaused);

  useEffect(() => {
    if (!hasActiveLeg) {
      setElapsedSeconds(0);
      return;
    }

    const updateTimer = () => {
      if (!activeLegRef.current) return;
      const startMs = new Date(activeLegRef.current.startTime).getTime();
      const nowMs = Date.now();
      let totalPaused = activeLegRef.current.totalPausedMs || 0;

      if (activeLegRef.current.isPaused && activeLegRef.current.pausedAt) {
        const currentPauseDuration = nowMs - new Date(activeLegRef.current.pausedAt).getTime();
        totalPaused += currentPauseDuration;
      }

      const diffSec = Math.max(0, Math.floor((nowMs - startMs - totalPaused) / 1000));
      setElapsedSeconds(diffSec);
    };

    updateTimer();
    if (isLegPaused) return;

    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [hasActiveLeg, isLegPaused]);

  // Explicitly check or request GPS permissions (native Android dialog or browser query)
  const requestGpsPermission = useCallback(async (): Promise<boolean> => {
    try {
      if (Capacitor.isNativePlatform()) {
        const check = await Geolocation.checkPermissions();
        if (check.location === 'granted') {
          setTrackingStatus((prev) => (prev === 'permission-denied' ? 'idle' : prev));
          setErrorMessage(null);
          return true;
        }
        const req = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
        if (req.location === 'granted') {
          setTrackingStatus((prev) => (prev === 'permission-denied' ? 'idle' : prev));
          setErrorMessage(null);
          return true;
        } else {
          setTrackingStatus('permission-denied');
          setErrorMessage(
            "Location permission was denied. Please allow Location in Android Settings > Apps > Captain's Logger > Permissions (select 'Allow all the time' for tracking while locked)."
          );
          return false;
        }
      } else if ('geolocation' in navigator) {
        return new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            () => {
              setTrackingStatus((prev) => (prev === 'permission-denied' ? 'idle' : prev));
              setErrorMessage(null);
              resolve(true);
            },
            (err) => {
              if (err.code === err.PERMISSION_DENIED) {
                setTrackingStatus('permission-denied');
                setErrorMessage('Location permission was denied in your browser settings.');
              } else {
                setErrorMessage(err.message || 'GPS location error.');
              }
              resolve(false);
            },
            { enableHighAccuracy: true, timeout: 10000 }
          );
        });
      }
      return true;
    } catch (err: any) {
      console.warn('GPS permission error:', err);
      setErrorMessage(err?.message || 'Error requesting GPS permissions.');
      return false;
    }
  }, []);

  // Opens native Android App Settings for easy access to "Allow all the time"
  const openDeviceSettings = useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await BackgroundGeolocation.openSettings();
      } catch (e) {
        console.warn('Failed to open native settings:', e);
      }
    }
  }, []);

  // Stop watching GPS position across both background and foreground listeners
  const stopWatchingPosition = useCallback(async () => {
    // 1. Remove native background geolocation watcher
    if (backgroundWatcherIdRef.current !== null) {
      const bId = backgroundWatcherIdRef.current;
      backgroundWatcherIdRef.current = null;
      try {
        await BackgroundGeolocation.removeWatcher({ id: bId });
      } catch (e) {
        console.warn('Failed to remove BackgroundGeolocation watcher:', e);
      }
    }

    // 2. Clear foreground watch if active
    if (foregroundWatchIdRef.current !== null) {
      const fId = foregroundWatchIdRef.current;
      foregroundWatchIdRef.current = null;
      try {
        if (typeof fId === 'string') {
          await Geolocation.clearWatch({ id: fId });
        } else if ('geolocation' in navigator) {
          navigator.geolocation.clearWatch(fId);
        }
      } catch (e) {
        console.warn('Failed to clear Geolocation watch:', e);
      }
    }

    releaseWakeLock();
  }, [releaseWakeLock]);

  // Process newly arrived GPS coordinates and update active passage leg
  const processNewFix = useCallback(
    (
      latitude: number,
      longitude: number,
      speedMps: number | null | undefined,
      headingDeg: number | null | undefined,
      accuracyMeters: number | null | undefined,
      timestampMs: number
    ) => {
      const currentSpeedKts = mpsToKnots(speedMps);

      const newFix: GpsFix = {
        lat: latitude,
        lon: longitude,
        timestamp: timestampMs,
        accuracyMeters: accuracyMeters != null ? Number(accuracyMeters.toFixed(1)) : undefined,
        speedKts: currentSpeedKts,
        headingDeg: headingDeg != null && !isNaN(headingDeg) ? Math.round(headingDeg) : undefined,
      };

      setCurrentFix(newFix);
      setErrorMessage(null);
      setTrackingStatus((prev) => (prev === 'permission-denied' || prev === 'error' ? 'tracking' : prev));

      // If leg is currently active and not paused, accumulate nautical distance
      const currentLeg = activeLegRef.current;
      if (!currentLeg || currentLeg.isPaused) {
        return;
      }

      const lastFix =
        currentLeg.fixes.length > 0
          ? currentLeg.fixes[currentLeg.fixes.length - 1]
          : null;

      // Drop duplicate or stale out-of-order fixes
      if (lastFix) {
        if (timestampMs < lastFix.timestamp) {
          return;
        }
        if (
          lastFix.lat === latitude &&
          lastFix.lon === longitude &&
          (timestampMs === lastFix.timestamp || timestampMs - lastFix.timestamp < 1000)
        ) {
          return;
        }
      }

      // Check stationary jitter against last tracked position (or last breadcrumb fix)
      const referencePos = lastTrackedPosRef.current || lastFix;
      const isJitter = referencePos
        ? isGpsJitter(
            referencePos,
            latitude,
            longitude,
            accuracyMeters ?? undefined,
            currentSpeedKts
          )
        : false;

      // Track incremental distance in exact unrounded NM so 1Hz sub-9m fixes never truncate to 0
      let deltaNm = 0;
      if (!isJitter) {
        if (referencePos) {
          deltaNm = haversineDistanceNmExact(
            referencePos.lat,
            referencePos.lon,
            latitude,
            longitude
          );
        }
        lastTrackedPosRef.current = {
          lat: latitude,
          lon: longitude,
          speedKts: currentSpeedKts,
        };
      }

      // Record breadcrumb fix if initial point or boat moved beyond profile distance filter / interval
      let shouldRecordFix = false;
      if (!lastFix) {
        shouldRecordFix = true;
      } else if (!isJitter) {
        const profileCfg = getGpsProfileConfig(gpsProfileRef.current);
        const movedMeters = haversineDistanceMeters(
          lastFix.lat,
          lastFix.lon,
          latitude,
          longitude
        );
        const timeSinceLastFixSec = (timestampMs - lastFix.timestamp) / 1000;

        if (
          movedMeters >= profileCfg.distanceFilterMeters ||
          timeSinceLastFixSec >= profileCfg.intervalSeconds
        ) {
          shouldRecordFix = true;
        }
      }

      // Keep 5 decimal places (~1.85 cm precision) during live accumulation
      const nextDistanceNm = Number((currentLeg.distanceNm + deltaNm).toFixed(5));
      const nextMaxSpeed = Math.max(currentLeg.maxSpeedKts || 0, currentSpeedKts);

      // Avoid redundant state updates when nothing changed
      if (
        !shouldRecordFix &&
        nextDistanceNm === currentLeg.distanceNm &&
        nextMaxSpeed === (currentLeg.maxSpeedKts || 0)
      ) {
        return;
      }

      let nextFixes = currentLeg.fixes;
      if (shouldRecordFix) {
        nextFixes = [...currentLeg.fixes, newFix];
        if (nextFixes.length > MAX_BREADCRUMB_POINTS) {
          // Keep first fix (departure) and trim oldest middle fixes
          nextFixes = [
            nextFixes[0],
            ...nextFixes.slice(nextFixes.length - (MAX_BREADCRUMB_POINTS - 1)),
          ];
        }
      }

      const updatedLeg: ActiveAutoLeg = {
        ...currentLeg,
        distanceNm: nextDistanceNm,
        maxSpeedKts: nextMaxSpeed,
        fixes: nextFixes,
      };

      // Keep activeLegRef updated synchronously so consecutive background fixes
      // never read stale state and overwrite previous points
      activeLegRef.current = updatedLeg;
      setActiveLeg(updatedLeg);

      const nextCentiNm = Math.round(nextDistanceNm * 100);
      if (
        shouldRecordFix ||
        nextCentiNm !== lastPersistedCentiNmRef.current ||
        nextMaxSpeed !== (currentLeg.maxSpeedKts || 0)
      ) {
        lastPersistedCentiNmRef.current = nextCentiNm;
        persistActiveLeg(updatedLeg);
      }
    },
    [persistActiveLeg]
  );

  // Instantly poll a fresh satellite position upon phone unlock if not recently updated
  useEffect(() => {
    const handleScreenUnlock = () => {
      if (document.visibilityState === 'visible' && activeLegRef.current && !activeLegRef.current.isPaused) {
        const lastFix =
          activeLegRef.current.fixes.length > 0
            ? activeLegRef.current.fixes[activeLegRef.current.fixes.length - 1]
            : null;
        // If background service already delivered a fresh fix within the last 6s, avoid redundant poll
        if (lastFix && Date.now() - lastFix.timestamp < 6000) {
          return;
        }
        Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 5000 })
          .then((pos) => {
            if (pos && pos.coords) {
              processNewFix(
                pos.coords.latitude,
                pos.coords.longitude,
                pos.coords.speed,
                pos.coords.heading,
                pos.coords.accuracy,
                pos.timestamp || Date.now()
              );
            }
          })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleScreenUnlock);
    return () => {
      document.removeEventListener('visibilitychange', handleScreenUnlock);
    };
  }, [processNewFix]);

  // Start watching GPS position (with background foreground service on Android)
  const startWatchingPosition = useCallback(async () => {
    // 1. Ensure permissions are granted on native Android
    if (Capacitor.isNativePlatform()) {
      try {
        const check = await Geolocation.checkPermissions();
        if (check.location !== 'granted') {
          const req = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
          if (req.location !== 'granted') {
            setTrackingStatus('permission-denied');
            setErrorMessage(
              "Location permission was denied. Please allow Location in Android Settings > Apps > Captain's Logger > Permissions (select 'Allow all the time' for tracking while locked)."
            );
            return;
          }
        }
      } catch (permErr) {
        console.warn('Native permission check failed:', permErr);
      }
    } else if (!('geolocation' in navigator)) {
      setTrackingStatus('error');
      setErrorMessage('Geolocation is not supported by your browser or device.');
      return;
    }

    if (backgroundWatcherIdRef.current !== null || foregroundWatchIdRef.current !== null) {
      await stopWatchingPosition();
    }

    requestWakeLock();

    // 2. On native Android: Start Background Geolocation service with persistent ongoing notification
    if (Capacitor.isNativePlatform()) {
      try {
        const isAnchoredOnly = Boolean(
          isAnchorWatchActiveRef.current && (!activeLegRef.current || activeLegRef.current.isPaused)
        );
        const id = await BackgroundGeolocation.addWatcher(
          {
            backgroundTitle: isAnchoredOnly
              ? "Captain's Logger — Anchor Watch"
              : "Captain's Logger — Passage Tracking",
            backgroundMessage: isAnchoredOnly
              ? 'Monitoring anchor swing radius & drag alarm...'
              : `Recording GPS track (${getGpsProfileConfig(gpsProfileRef.current).label})...`,
            requestPermissions: true,
            stale: true,
            // Keep native displacement filter at 0 so Android emits updates continuously when slow/drifting/anchored
            distanceFilter: 0,
          },
          (pos?: Location, err?: any) => {
            if (err) {
              console.warn('BackgroundGeolocation watch error:', err);
              if (err.code === 'NOT_AUTHORIZED') {
                setTrackingStatus('permission-denied');
                setErrorMessage(
                  "Location permission was denied. Please allow Location in Android Settings > Apps > Captain's Logger > Permissions (select 'Allow all the time')."
                );
              } else {
                setErrorMessage(err.message || 'Background GPS location error.');
              }
              return;
            }

            if (!pos) return;
            processNewFix(
              pos.latitude,
              pos.longitude,
              pos.speed,
              pos.bearing,
              pos.accuracy,
              pos.time || Date.now()
            );
          }
        );

        backgroundWatcherIdRef.current = id;

        // Poll an immediate location fix in parallel for instant satellite lock
        Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 8000 })
          .then((pos) => {
            if (pos && pos.coords) {
              processNewFix(
                pos.coords.latitude,
                pos.coords.longitude,
                pos.coords.speed,
                pos.coords.heading,
                pos.coords.accuracy,
                pos.timestamp || Date.now()
              );
            }
          })
          .catch((e) => console.debug('Native fast-poll non-fatal:', e));

        return;
      } catch (bgErr: any) {
        console.warn('BackgroundGeolocation.addWatcher failed, falling back to foreground Geolocation.watchPosition:', bgErr);
      }
    }

    // 3. Fallback to standard Geolocation.watchPosition (web browser / desktop)
    try {
      // Immediately poll a fix for instant satellite lock
      Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 8000 })
        .then((pos) => {
          if (pos && pos.coords) {
            processNewFix(
              pos.coords.latitude,
              pos.coords.longitude,
              pos.coords.speed,
              pos.coords.heading,
              pos.coords.accuracy,
              pos.timestamp || Date.now()
            );
          }
        })
        .catch((e) => console.debug('Browser fast-poll non-fatal:', e));

      const id = await Geolocation.watchPosition(
        {
          enableHighAccuracy: true,
          maximumAge: Math.max(1000, getGpsProfileConfig(gpsProfileRef.current).intervalSeconds * 1000),
          timeout: 25000,
        },
        (pos: Position | null, err: any) => {
          if (err) {
            console.warn('GPS AutoLeg watch error:', err);
            const msg = (err?.message || '').toLowerCase();
            if (msg.includes('denied') || err?.code === 1) {
              setTrackingStatus('permission-denied');
              setErrorMessage(
                "Location permission was denied. Please allow Location in browser / app settings."
              );
            } else if (msg.includes('unavailable') || err?.code === 2) {
              setErrorMessage('GPS position currently unavailable. Waiting for satellite fix...');
            } else {
              setErrorMessage(err?.message || 'GPS location error.');
            }
            return;
          }

          if (!pos || !pos.coords) return;
          const { latitude, longitude, speed, heading, accuracy } = pos.coords;
          const nowMs = pos.timestamp || Date.now();

          processNewFix(
            latitude,
            longitude,
            speed,
            heading,
            accuracy,
            nowMs
          );
        }
      );
      foregroundWatchIdRef.current = id;
    } catch (watchErr: any) {
      console.warn('Geolocation.watchPosition failed:', watchErr);
      const msg = (watchErr?.message || '').toLowerCase();
      if (msg.includes('denied')) {
        setTrackingStatus('permission-denied');
        setErrorMessage(
          "Location permission was denied. Please allow Location in browser / app settings."
        );
      } else {
        setErrorMessage(watchErr?.message || 'Failed to start GPS tracking.');
      }
    }
  }, [processNewFix, requestWakeLock, stopWatchingPosition]);

  // Dynamically reconfigure active GPS watcher when profile changes mid-track
  const isInitialMountRef = useRef(true);
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    if (backgroundWatcherIdRef.current !== null || foregroundWatchIdRef.current !== null) {
      void startWatchingPosition();
    }
  }, [gpsProfile, startWatchingPosition]);

  // Resume tracking on mount if an unpaused active leg exists in storage
  useEffect(() => {
    if (activeLeg && !activeLeg.isPaused) {
      startWatchingPosition();
    }
    return () => {
      stopWatchingPosition();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep background GPS alive when Anchor Watch is armed, even without an active passage leg
  useEffect(() => {
    if (isAnchorWatchActive) {
      if (backgroundWatcherIdRef.current === null && foregroundWatchIdRef.current === null) {
        startWatchingPosition();
      }
    } else {
      if (!activeLegRef.current || activeLegRef.current.isPaused) {
        stopWatchingPosition();
      }
    }
  }, [isAnchorWatchActive, startWatchingPosition, stopWatchingPosition]);

  // User Action: Start AutoLeg
  const startAutoLeg = useCallback(
    async (tripId: string) => {
      if (Capacitor.isNativePlatform()) {
        const granted = await requestGpsPermission();
        if (!granted) return;
      }

      const nowIso = new Date().toISOString();
      const initialLeg: ActiveAutoLeg = {
        tripId,
        startTime: nowIso,
        isPaused: false,
        totalPausedMs: 0,
        fixes: currentFix ? [currentFix] : [],
        distanceNm: 0,
        maxSpeedKts: currentFix?.speedKts || 0,
      };

      activeLegRef.current = initialLeg;
      lastTrackedPosRef.current = currentFix
        ? { lat: currentFix.lat, lon: currentFix.lon, speedKts: currentFix.speedKts }
        : null;
      lastPersistedCentiNmRef.current = 0;
      setActiveLeg(initialLeg);
      setTrackingStatus('tracking');
      setErrorMessage(null);
      persistActiveLeg(initialLeg);
      startWatchingPosition();
    },
    [currentFix, persistActiveLeg, requestGpsPermission, startWatchingPosition]
  );

  // User Action: Pause AutoLeg
  const pauseAutoLeg = useCallback(() => {
    if (!activeLegRef.current) return;
    const nowIso = new Date().toISOString();
    const pausedLeg: ActiveAutoLeg = {
      ...activeLegRef.current,
      isPaused: true,
      pausedAt: nowIso,
    };

    activeLegRef.current = pausedLeg;
    lastTrackedPosRef.current = null;
    setActiveLeg(pausedLeg);
    setTrackingStatus('paused');
    persistActiveLeg(pausedLeg);
    releaseWakeLock();
  }, [persistActiveLeg, releaseWakeLock]);

  // User Action: Resume AutoLeg
  const resumeAutoLeg = useCallback(() => {
    if (!activeLegRef.current) return;
    const current = activeLegRef.current;
    let addPauseMs = 0;
    if (current.pausedAt) {
      addPauseMs = Date.now() - new Date(current.pausedAt).getTime();
    }

    const resumedLeg: ActiveAutoLeg = {
      ...current,
      isPaused: false,
      pausedAt: undefined,
      totalPausedMs: (current.totalPausedMs || 0) + Math.max(0, addPauseMs),
    };

    activeLegRef.current = resumedLeg;
    lastTrackedPosRef.current = null;
    setActiveLeg(resumedLeg);
    setTrackingStatus('tracking');
    persistActiveLeg(resumedLeg);
    startWatchingPosition();
  }, [persistActiveLeg, startWatchingPosition]);

  // User Action: Finish AutoLeg (calculates completed summary and cleans up)
  const finishAutoLeg = useCallback((): CompletedLegSummary | null => {
    const current = activeLegRef.current;
    if (!current) return null;

    stopWatchingPosition();
    const finalTrackedPos = lastTrackedPosRef.current;
    activeLegRef.current = null;
    lastTrackedPosRef.current = null;
    lastPersistedCentiNmRef.current = 0;

    const arrivalIso = new Date().toISOString();
    const startMs = new Date(current.startTime).getTime();
    const endMs = new Date(arrivalIso).getTime();
    const totalDurationHours = Math.max(
      0.01,
      (endMs - startMs - (current.totalPausedMs || 0)) / (1000 * 3600)
    );

    // Ensure the latest fix is appended to trackPoints if newer than the last recorded breadcrumb
    const finalFixes = current.fixes ? [...current.fixes] : [];
    if (currentFix && !current.isPaused) {
      const lastRecorded = finalFixes.length > 0 ? finalFixes[finalFixes.length - 1] : null;
      if (
        !lastRecorded ||
        (currentFix.timestamp > lastRecorded.timestamp &&
          (currentFix.lat !== lastRecorded.lat || currentFix.lon !== lastRecorded.lon))
      ) {
        finalFixes.push(currentFix);
      }
    }

    const firstFix = finalFixes.length > 0 ? finalFixes[0] : null;
    const lastFix =
      currentFix || (finalFixes.length > 0 ? finalFixes[finalFixes.length - 1] : null);

    // Include any final unpaused movement from finalTrackedPos to currentFix
    let accumulatedNm = current.distanceNm || 0;
    if (currentFix && !current.isPaused && finalTrackedPos) {
      if (
        !isGpsJitter(
          finalTrackedPos,
          currentFix.lat,
          currentFix.lon,
          currentFix.accuracyMeters,
          currentFix.speedKts
        )
      ) {
        accumulatedNm += haversineDistanceNmExact(
          finalTrackedPos.lat,
          finalTrackedPos.lon,
          currentFix.lat,
          currentFix.lon
        );
      }
    }

    // Reconcile with breadcrumb path distance (rescues legs where incremental distance wasn't accumulated)
    const breadcrumbDistanceNm = calculateTrackDistanceNm(finalFixes);
    const rawDistanceNm =
      (current.totalPausedMs || 0) === 0
        ? Math.max(accumulatedNm, breadcrumbDistanceNm)
        : accumulatedNm > 0
        ? accumulatedNm
        : breadcrumbDistanceNm;

    const computedDistanceNm = Number(rawDistanceNm.toFixed(2));
    const avgSpeed =
      computedDistanceNm > 0
        ? Number((computedDistanceNm / totalDurationHours).toFixed(1))
        : 0;

    const summary: CompletedLegSummary = {
      departureTime: current.startTime.slice(0, 16), // YYYY-MM-DDTHH:mm format for HTML datetime-local
      arrivalTime: arrivalIso.slice(0, 16),
      distanceNm: computedDistanceNm,
      departureCoordinates: firstFix ? { lat: firstFix.lat, lon: firstFix.lon } : undefined,
      arrivalCoordinates: lastFix ? { lat: lastFix.lat, lon: lastFix.lon } : undefined,
      maxSpeedKts: current.maxSpeedKts || undefined,
      avgSpeedKts: avgSpeed > 0 ? avgSpeed : undefined,
      elapsedSeconds,
      trackPoints: finalFixes.length > 0 ? finalFixes : undefined,
    };

    setActiveLeg(null);
    setTrackingStatus('idle');
    persistActiveLeg(null);
    return summary;
  }, [currentFix, elapsedSeconds, persistActiveLeg, stopWatchingPosition]);

  // User Action: Cancel / Discard AutoLeg
  const cancelAutoLeg = useCallback(() => {
    stopWatchingPosition();
    activeLegRef.current = null;
    lastTrackedPosRef.current = null;
    setActiveLeg(null);
    setTrackingStatus('idle');
    setErrorMessage(null);
    persistActiveLeg(null);
  }, [persistActiveLeg, stopWatchingPosition]);

  // Computed averages & metrics
  const avgSpeedKts =
    elapsedSeconds > 30 && activeLeg && activeLeg.distanceNm > 0
      ? Number((activeLeg.distanceNm / (elapsedSeconds / 3600)).toFixed(1))
      : 0;

  return {
    activeLeg,
    currentFix,
    trackingStatus,
    errorMessage,
    isWakeLockActive,
    elapsedSeconds,
    avgSpeedKts,
    gpsProfile,
    setGpsProfile,
    activeProfileConfig: getGpsProfileConfig(gpsProfile),
    requestGpsPermission,
    openDeviceSettings,
    isAnchorWatchActive,
    setIsAnchorWatchActive,
    startAutoLeg,
    pauseAutoLeg,
    resumeAutoLeg,
    finishAutoLeg,
    cancelAutoLeg,
  };
}
