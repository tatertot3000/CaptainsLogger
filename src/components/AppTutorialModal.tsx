import React, { useEffect, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Compass,
  FileText,
  Fuel,
  Gauge,
  HelpCircle,
  Moon,
  Navigation,
  Package,
  Radio,
  Sailboat,
  Settings,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

export type AppSectionTab = 'maintenance' | 'sail' | 'fuel' | 'parts' | 'settings';

const TUTORIAL_STORAGE_KEY = 'captains_logger_tutorial_completed_v1';

export function hasCompletedTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTutorialCompleted(completed: boolean): void {
  try {
    if (completed) {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

interface TutorialFeature {
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  title: string;
  description: string;
}

interface TutorialPage {
  id: string;
  tab: AppSectionTab;
  tabLabel: string;
  badge: string;
  title: string;
  subtitle: string;
  tip: string;
  headerIcon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  features: TutorialFeature[];
}

const TUTORIAL_PAGES: TutorialPage[] = [
  {
    id: 'app-overview',
    tab: 'sail',
    tabLabel: 'Overview',
    badge: 'Welcome Aboard • Quick Overview',
    title: "Welcome to Captain's Logger",
    subtitle:
      "Your all-in-one offline ship's logbook for phone and desktop. Here is a quick look at what you can manage on board:",
    tip: 'Next, we will jump straight into Settings to configure your boat, then walk through each section one by one.',
    headerIcon: Compass,
    accentBg: 'bg-sky-500/15',
    accentBorder: 'border-sky-500/40',
    accentText: 'text-sky-300',
    features: [
      {
        icon: Sailboat,
        iconColor: 'text-teal-400',
        title: 'Voyage Tracking with GPS',
        description:
          'Log multi-leg voyages, record live background GPS tracks with auto-calculated nautical miles, view route maps, upload passage photos, and run Anchor Watch.',
      },
      {
        icon: Wrench,
        iconColor: 'text-amber-400',
        title: 'Maintenance Tracker & Manuals',
        description:
          'Stay on top of engine-hour and calendar service intervals, attach repair photos & PDF invoices, and keep equipment PDF manuals offline.',
      },
      {
        icon: Package,
        iconColor: 'text-emerald-400',
        title: 'Parts & Consumables Locker',
        description:
          'Track New vs. Used spare parts, consumable fluid containers, boat stowage locations, part photos, and low-supply alerts.',
      },
      {
        icon: Fuel,
        iconColor: 'text-cyan-400',
        title: 'Fuel Log & Multi-Device Sync',
        description:
          'Monitor estimated tank levels, log fill-ups and additives, and optionally sync your entire logbook and media between phone and PC.',
      },
    ],
  },
  {
    id: 'setup-settings',
    tab: 'settings',
    tabLabel: 'Settings',
    badge: 'Step 1 • Initial Setup',
    title: 'Configure Your Vessel in Settings',
    subtitle:
      'Before logging passages or maintenance, use the Settings tab (shown behind this guide) to set up your vessel and sync preferences.',
    tip: 'Your logbook works 100% offline at sea on phone or desktop, and syncs automatically when back in signal.',
    headerIcon: Settings,
    accentBg: 'bg-sky-500/15',
    accentBorder: 'border-sky-500/40',
    accentText: 'text-sky-300',
    features: [
      {
        icon: Sailboat,
        iconColor: 'text-sky-400',
        title: 'Vessel Profile & Engine Hours',
        description:
          'Enter your boat name, make/model, engine model, starting engine hours, fuel tank capacity, fuel type, and a starting burn rate (GPH) baseline before fill-ups are logged.',
      },
      {
        icon: Anchor,
        iconColor: 'text-teal-400',
        title: 'Boatbuilder Insignia & Categories',
        description:
          'Choose from 27 sailboat builder logos or upload a custom burgee, and add custom system categories for your vessel.',
      },
      {
        icon: Zap,
        iconColor: 'text-amber-400',
        title: 'GPS Polling & Battery Profile',
        description:
          'Pick a GPS update interval from Real-Time (1s) to Ocean (60s) to balance track detail and phone battery life.',
      },
      {
        icon: Cloud,
        iconColor: 'text-emerald-400',
        title: 'Cloud Sync & Portable Backups',
        description:
          'Optionally connect a free Supabase project to sync logbook entries, photos, and PDFs across devices, or export JSON/CSV backups.',
      },
    ],
  },
  {
    id: 'passage-log',
    tab: 'sail',
    tabLabel: 'Passage Log',
    badge: 'Section 1 • Voyages & GPS',
    title: 'Passage Log, GPS AutoLeg & Anchor Watch',
    subtitle:
      'Record multi-leg voyages with live GPS instrumentation, interactive route charts, and an anchor drag alarm.',
    tip: 'Start GPS AutoLeg when casting off — it runs in the background even with your phone screen locked.',
    headerIcon: Compass,
    accentBg: 'bg-teal-500/15',
    accentBorder: 'border-teal-500/40',
    accentText: 'text-teal-300',
    features: [
      {
        icon: Radio,
        iconColor: 'text-emerald-400',
        title: 'GPS AutoLeg Cockpit',
        description:
          'Tracks live SOG, COG, elapsed time, and nautical miles. When you finish a leg, GPS distance, times, speeds, and track map auto-fill your logbook entry.',
      },
      {
        icon: Navigation,
        iconColor: 'text-sky-400',
        title: 'Voyages, Legs & Weather Logs',
        description:
          'Log departure/arrival ports, propulsion mode (Sail, Motor, Motor-Sail), wind, sea state, sails set, engine hours, fuel %, and crew.',
      },
      {
        icon: Camera,
        iconColor: 'text-emerald-400',
        title: 'Passage & Voyage Photos',
        description:
          'Upload and attach photos directly to individual passage legs or your overall voyage gallery, saved offline and synced to the cloud.',
      },
      {
        icon: Compass,
        iconColor: 'text-teal-400',
        title: 'Interactive GPS Track Maps',
        description:
          'View live or completed passage tracks on zoomable marine charts with departure/arrival markers and speed stats.',
      },
      {
        icon: Anchor,
        iconColor: 'text-amber-400',
        title: 'Anchor Watch & Drag Alarm',
        description:
          'Drop a digital anchor pin, set your swing radius in feet, and get an audible alarm if your vessel drifts outside the circle.',
      },
    ],
  },
  {
    id: 'maintenance',
    tab: 'maintenance',
    tabLabel: 'Maintenance',
    badge: 'Section 2 • Schedules & Manuals',
    title: 'Maintenance Schedules, Logs & Manuals',
    subtitle:
      'Stay ahead of engine, rigging, and safety upkeep with hour-based and calendar-based service reminders.',
    tip: 'Completing a scheduled task automatically logs the service date/hours, resets the next due target, and deducts linked spares.',
    headerIcon: Wrench,
    accentBg: 'bg-amber-500/15',
    accentBorder: 'border-amber-500/40',
    accentText: 'text-amber-300',
    features: [
      {
        icon: Gauge,
        iconColor: 'text-amber-400',
        title: 'Dual Engine-Hour & Day Tracking',
        description:
          'Tasks automatically turn Due Soon or Overdue based on either calendar days or current vessel engine hours.',
      },
      {
        icon: CheckCircle2,
        iconColor: 'text-emerald-400',
        title: 'One-Tap Service Completion',
        description:
          'Mark tasks done to record service history, cost, notes, and automatically deduct linked filters, impellers, or oil from your Parts Locker.',
      },
      {
        icon: Camera,
        iconColor: 'text-sky-400',
        title: 'Photos & PDF Invoices',
        description:
          'Attach before/after repair photos and PDF receipts or yard invoices directly to maintenance schedules and history logs.',
      },
      {
        icon: BookOpen,
        iconColor: 'text-indigo-400',
        title: 'Offline PDF Service Manuals',
        description:
          'Store Yanmar, Racor, or equipment manuals in the Service Manuals locker and open them offline directly from linked tasks or parts.',
      },
    ],
  },
  {
    id: 'fuel-log',
    tab: 'fuel',
    tabLabel: 'Fuel Log',
    badge: 'Section 3 • Fuel & Additives',
    title: 'Fuel Log & Tank Level Estimator',
    subtitle:
      'Monitor your estimated tank level at sea, track refueling costs, and log diesel/gas additives automatically.',
    tip: 'Your Settings burn rate (GPH) is used as a starting baseline — after 2+ fill-ups with advancing engine hours, GPH is auto-calculated from your actual fuel logs.',
    headerIcon: Fuel,
    accentBg: 'bg-cyan-500/15',
    accentBorder: 'border-cyan-500/40',
    accentText: 'text-cyan-300',
    features: [
      {
        icon: Fuel,
        iconColor: 'text-cyan-400',
        title: 'Live Estimated Tank Gauge',
        description:
          'Calculates remaining gallons and tank percentage automatically from your last fill-up, engine hours run, and burn rate.',
      },
      {
        icon: FileText,
        iconColor: 'text-sky-400',
        title: 'Auto-Calculated GPH & Fill-Up History',
        description:
          'Log gallons added, price per gallon, full vs. partial fills, and engine hours. After 2 or more fill-ups, your real-world GPH is auto-calculated from runtime and gallons burned.',
      },
      {
        icon: Gauge,
        iconColor: 'text-amber-400',
        title: 'Additive Dosage Tracking',
        description:
          'Select fuel stabilizers or biocides (like Biobor) during fill-ups to log dosage and deduct ounces from your Parts Locker.',
      },
    ],
  },
  {
    id: 'parts-locker',
    tab: 'parts',
    tabLabel: 'Parts Locker',
    badge: 'Section 4 • Inventory & Spares',
    title: 'Spare Parts & Consumables Locker',
    subtitle:
      'Know exactly what spares and fluids are on board, whether they are new or used spares, and where they are stowed.',
    tip: 'Set a Minimum Qty threshold on critical spares so the top status bar warns you before running low.',
    headerIcon: Package,
    accentBg: 'bg-emerald-500/15',
    accentBorder: 'border-emerald-500/40',
    accentText: 'text-emerald-300',
    features: [
      {
        icon: Package,
        iconColor: 'text-emerald-400',
        title: 'Separate New & Used Part Counts',
        description:
          'Track New and Used (tested/reconditioned backup) quantities independently for each spare part, with quick +/- steppers.',
      },
      {
        icon: Fuel,
        iconColor: 'text-cyan-400',
        title: 'Consumable Containers',
        description:
          'Track open vs. sealed bottles and jugs (oz, qt, gal) for engine oil, coolant, and fuel additives.',
      },
      {
        icon: Camera,
        iconColor: 'text-sky-400',
        title: 'Part Photos, Stowage & Cross-Refs',
        description:
          'Save boat stowage locations, OEM and cross-reference part numbers, photos of labels/parts, and quick vendor search links.',
      },
    ],
  },
  {
    id: 'bridge-controls',
    tab: 'settings',
    tabLabel: 'Settings',
    badge: 'Wrap-Up • Quick Bridge Controls',
    title: 'Header Controls & Ready to Configure',
    subtitle:
      'The top bar stays visible from every screen so you can check vessel health or update engine hours in one tap.',
    tip: 'You can replay this guide anytime from Settings → App Tutorial & Setup Guide.',
    headerIcon: HelpCircle,
    accentBg: 'bg-indigo-500/15',
    accentBorder: 'border-indigo-500/40',
    accentText: 'text-indigo-300',
    features: [
      {
        icon: Gauge,
        iconColor: 'text-amber-400',
        title: 'Quick Engine Hours Pill (Top Right)',
        description:
          'Tap the engine hours counter in the header anytime to log new hours and see upcoming maintenance milestones.',
      },
      {
        icon: Moon,
        iconColor: 'text-rose-400',
        title: 'Red-Light Night Watch Mode',
        description:
          'Tap the Moon icon in the top right to switch to a red-tinted night display that preserves your night vision in the cockpit.',
      },
      {
        icon: Cloud,
        iconColor: 'text-sky-400',
        title: 'Sync Status & Quick Status Strip',
        description:
          'The status pill shows local/cloud sync health, while the 3-card strip below jumps straight to Overdue Maintenance, Fuel/Manuals, or Low Spares.',
      },
    ],
  },
];

interface AppTutorialModalProps {
  isOpen: boolean;
  onSelectTab: (tab: AppSectionTab) => void;
  onClose: () => void;
}

export const AppTutorialModal: React.FC<AppTutorialModalProps> = ({
  isOpen,
  onSelectTab,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  // Reset to page 1 whenever opened and switch the underlying tab to match
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      onSelectTab(TUTORIAL_PAGES[0].tab);
    }
  }, [isOpen, onSelectTab]);

  if (!isOpen) return null;

  const page = TUTORIAL_PAGES[stepIndex];
  const HeaderIcon = page.headerIcon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_PAGES.length - 1;

  const goToStep = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TUTORIAL_PAGES.length - 1, nextIdx));
    setStepIndex(clamped);
    onSelectTab(TUTORIAL_PAGES[clamped].tab);
  };

  const handleDismiss = () => {
    setTutorialCompleted(true);
    onClose();
  };

  const handleFinish = () => {
    setTutorialCompleted(true);
    onSelectTab('settings');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      style={{
        paddingTop: 'max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))',
        paddingBottom: 'max(0.75rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem))',
      }}
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Pinned Modal Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/60 shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${page.accentBg} ${page.accentBorder}`}
              >
                <HeaderIcon className={`w-5 h-5 ${page.accentText}`} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${page.accentText}`}>
                    {page.badge}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                    {stepIndex + 1} / {TUTORIAL_PAGES.length}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight mt-0.5">
                  {page.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer shrink-0"
              title="Cancel Tutorial"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Clickable Step Progress Dots */}
          <div className="flex items-center gap-1.5">
            {TUTORIAL_PAGES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => goToStep(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? 'flex-[2] bg-sky-400'
                    : idx < stepIndex
                    ? 'flex-1 bg-sky-600/70 hover:bg-sky-500'
                    : 'flex-1 bg-slate-700 hover:bg-slate-600'
                }`}
                title={`Step ${idx + 1}: ${p.tabLabel}`}
                aria-label={`Go to step ${idx + 1}: ${p.title}`}
              />
            ))}
          </div>
        </div>

        {/* Scrollable Page Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {page.subtitle}
          </p>

          <div className="space-y-2.5">
            {page.features.map((feat) => {
              const FeatIcon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                    <FeatIcon className={`w-4 h-4 ${feat.iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {feat.title}
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-400 leading-relaxed mt-0.5">
                      {feat.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-sky-950/40 border border-sky-700/40 rounded-xl px-3 py-2.5 text-[11px] sm:text-xs text-sky-200 flex items-start gap-2">
            <Compass className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-white">Captain&apos;s Tip:</strong> {page.tip}
            </span>
          </div>
        </div>

        {/* Pinned Footer Navigation */}
        <div className="p-3.5 border-t border-slate-800 bg-slate-950/60 shrink-0 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            Cancel Tutorial
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => goToStep(stepIndex - 1)}
                className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => goToStep(stepIndex + 1)}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 transition shadow cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition shadow cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Finish &amp; Open Settings</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
