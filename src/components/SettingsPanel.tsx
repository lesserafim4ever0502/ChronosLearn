import { Bell, Database, FolderOpen, Languages, Moon, RefreshCcw, RotateCcw, ShieldCheck, SlidersHorizontal, Sun, Wrench } from "lucide-react";
import { openPath } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { DataProtectionStatus } from "../utils/tauriBridge";
import type { Locale } from "../i18n";
import { translate } from "../i18n";
import { normalizeDataRoot, useSettingsStore, type StartupView, type ThemeMode } from "../store/useSettingsStore";

interface SettingsPanelProps {
  dataStatus: DataProtectionStatus | null;
  dataActionBusy: "export" | "restore" | null;
  dataActionMessage: string | null;
  onCreateDataExport: () => void;
  onRestoreLatestBackup: () => void;
}

export default function SettingsPanel({
  dataStatus,
  dataActionBusy,
  dataActionMessage,
  onCreateDataExport,
  onRestoreLatestBackup,
}: SettingsPanelProps) {
  const {
    language,
    theme,
    defaultView,
    scheduleReminders,
    reviewReminders,
    autoSyncNotebook,
    dataRoot,
    compactMode,
    performanceDiagnostics,
    setLanguage,
    setTheme,
    setDefaultView,
    setScheduleReminders,
    setReviewReminders,
    setAutoSyncNotebook,
    setDataRoot,
    setCompactMode,
    setPerformanceDiagnostics,
    resetSettings,
  } = useSettingsStore();
  const t = (key: string) => translate(language, key);
  const [draftDataRoot, setDraftDataRoot] = useState(dataRoot);

  useEffect(() => {
    setDraftDataRoot(dataRoot);
  }, [dataRoot]);

  const handleResetSettings = () => {
    if (window.confirm(t("settings.resetConfirm"))) {
      resetSettings();
    }
  };

  const handleApplyDataRoot = () => {
    const nextDataRoot = normalizeDataRoot(draftDataRoot);
    if (!window.confirm(t("settings.dataRootConfirm"))) return;
    setDataRoot(nextDataRoot);
    window.setTimeout(() => window.location.reload(), 120);
  };

  const handleOpenNotebookDir = async () => {
    if (!dataStatus?.notebook_dir) return;
    await openPath(dataStatus.notebook_dir);
  };

  return (
    <div className="settings-workspace h-full overflow-y-auto bg-[var(--chronos-bg)] text-[var(--chronos-text)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6">
        <header className="border-b border-[var(--chronos-border)] pb-5">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-[var(--chronos-muted)]">
            ChronosLearn
          </p>
          <h1 className="mt-2 text-2xl font-black tracking-tight">{t("settings.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-[var(--chronos-muted)]">
            {t("settings.subtitle")}
          </p>
        </header>

        <section className="settings-section">
          <SectionTitle icon={<SlidersHorizontal size={16} />} title={t("settings.general")} />
          <div className="settings-list">
            <SettingRow icon={<Languages size={16} />} label={t("settings.language")} scope={t("settings.scope.global")} scopeType="global">
              <SegmentedControl
                options={[
                  { label: t("settings.zh"), value: "zh-CN" },
                  { label: t("settings.en"), value: "en-US" },
                ]}
                value={language}
                onChange={(value) => setLanguage(value as Locale)}
              />
            </SettingRow>
            <SettingRow label={t("settings.defaultView")} scope={t("settings.scope.global")} scopeType="global">
              <SegmentedControl
                options={[
                  { label: t("settings.defaultView.calendar"), value: "calendar" },
                  { label: t("settings.defaultView.review"), value: "review" },
                  { label: t("settings.defaultView.whiteboard"), value: "whiteboard" },
                ]}
                value={defaultView}
                onChange={(value) => setDefaultView(value as StartupView)}
              />
            </SettingRow>
            <SettingRow icon={<Bell size={16} />} label={t("settings.scheduleReminders")} scope={t("settings.scope.global")} scopeType="global">
              <Toggle checked={scheduleReminders} onChange={setScheduleReminders} t={t} />
            </SettingRow>
            <SettingRow label={t("settings.reviewReminders")} scope={t("settings.scope.global")} scopeType="global">
              <Toggle checked={reviewReminders} onChange={setReviewReminders} t={t} />
            </SettingRow>
          </div>
        </section>

        <section className="settings-section">
          <SectionTitle icon={theme === "dark" ? <Moon size={16} /> : <Sun size={16} />} title={t("settings.appearance")} />
          <div className="settings-list">
            <SettingRow label={t("settings.theme")} scope={t("settings.scope.global")} scopeType="global">
              <SegmentedControl
                options={[
                  { label: t("settings.followSystem"), value: "system" },
                  { label: t("settings.light"), value: "light" },
                  { label: t("settings.dark"), value: "dark" },
                ]}
                value={theme}
                onChange={(value) => setTheme(value as ThemeMode)}
              />
            </SettingRow>
            <SettingRow label={t("settings.compactMode")} scope={t("settings.scope.global")} scopeType="global">
              <Toggle checked={compactMode} onChange={setCompactMode} t={t} />
            </SettingRow>
          </div>
        </section>

        <section className="settings-section">
          <SectionTitle icon={<ShieldCheck size={16} />} title={t("settings.dataProtection")} />
          <p className="settings-hint">{t("settings.dataProtectionHint")}</p>
          <div className="settings-list mt-3">
            <SettingRow icon={<FolderOpen size={16} />} label={t("settings.dataRoot")} scope={t("settings.scope.global")} scopeType="global">
              <div className="settings-path-control">
                <input
                  aria-label={t("settings.dataRoot")}
                  className="settings-path-input"
                  onChange={(event) => setDraftDataRoot(event.target.value)}
                  placeholder={t("settings.dataRootPlaceholder")}
                  value={draftDataRoot}
                />
                <button
                  className="settings-action"
                  disabled={normalizeDataRoot(draftDataRoot) === normalizeDataRoot(dataRoot)}
                  onClick={handleApplyDataRoot}
                  type="button"
                >
                  {t("settings.applyDataRoot")}
                </button>
              </div>
            </SettingRow>
            <MetricRow label={t("db.schema")} value={dataStatus ? `${dataStatus.schema_version}/${dataStatus.latest_schema_version}` : t("db.loading")} />
            <MetricRow label={t("settings.activeDataRoot")} value={dataStatus?.data_dir ?? t("db.loading")} />
            <MetricRow label={t("settings.notebookImportDir")} value={dataStatus?.notebook_dir ?? t("db.loading")} />
            <MetricRow label={t("db.integrity")} value={dataStatus ? (dataStatus.integrity_ok ? t("db.integrity.ok") : t("db.integrity.bad")) : t("db.loading")} />
            <MetricRow label={t("db.backups")} value={dataStatus ? `${dataStatus.backup_count}${t("db.countSuffix")}` : t("db.loading")} />
            <MetricRow label={t("db.path")} value={dataStatus?.db_path ?? t("db.loading")} />
            <MetricRow label={t("db.latestBackup")} value={dataStatus?.latest_backup?.path ?? t("settings.notConfigured")} />
            <MetricRow label={t("db.legacyCandidates")} value={dataStatus?.legacy_candidates.length ? String(dataStatus.legacy_candidates.length) : t("settings.notConfigured")} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="settings-action" disabled={dataActionBusy !== null} onClick={onCreateDataExport} type="button">
              {dataActionBusy === "export" ? t("db.exporting") : t("db.export")}
            </button>
            <button className="settings-action settings-action-warn" disabled={dataActionBusy !== null || !dataStatus?.latest_backup} onClick={onRestoreLatestBackup} type="button">
              {dataActionBusy === "restore" ? t("db.restoring") : t("db.restoreLatest")}
            </button>
            <button className="settings-action" disabled={!dataStatus?.notebook_dir} onClick={handleOpenNotebookDir} type="button">
              {t("settings.openNotebookDir")}
            </button>
          </div>
          {dataActionMessage ? <p className="settings-message">{dataActionMessage}</p> : null}
        </section>

        <section className="settings-section">
          <SectionTitle icon={<Database size={16} />} title={t("settings.integrations")} />
          <div className="settings-list">
            <MetricRow label={t("settings.notebookRoot")} value={dataStatus?.notebook_dir ?? t("db.loading")} />
            <SettingRow icon={<RefreshCcw size={16} />} label={t("settings.autoSyncNotebook")} scope={t("settings.scope.global")} scopeType="global">
              <Toggle checked={autoSyncNotebook} onChange={setAutoSyncNotebook} t={t} />
            </SettingRow>
            <MetricRow label={t("settings.drag2note")} value={t("settings.localOnly")} scope={t("settings.scope.status")} scopeType="status" />
            <MetricRow label={t("settings.odin")} value={t("settings.ready")} scope={t("settings.scope.status")} scopeType="status" />
          </div>
        </section>

        <section className="settings-section">
          <SectionTitle icon={<Wrench size={16} />} title={t("settings.diagnostics")} />
          <div className="settings-list">
            <SettingRow label={t("settings.performanceDiagnostics")} scope={t("settings.scope.global")} scopeType="global">
              <Toggle checked={performanceDiagnostics} onChange={setPerformanceDiagnostics} t={t} />
            </SettingRow>
            <MetricRow label={t("settings.databaseIntegrity")} value={dataStatus?.integrity_ok ? t("db.integrity.ok") : t("db.loading")} scope={t("settings.scope.status")} scopeType="status" />
            <SettingRow icon={<RotateCcw size={16} />} label={t("settings.reset")} scope={t("settings.scope.global")} scopeType="global">
              <button className="settings-action settings-action-warn" onClick={handleResetSettings} type="button">
                {t("settings.reset")}
              </button>
            </SettingRow>
          </div>
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 text-sm font-black text-[var(--chronos-text)]">
      <span className="grid size-7 place-items-center rounded-md bg-[var(--chronos-accent-soft)] text-[var(--chronos-accent)]">
        {icon}
      </span>
      {title}
    </div>
  );
}

function SettingRow({
  icon,
  label,
  scope,
  scopeType,
  children,
}: {
  icon?: ReactNode;
  label: string;
  scope?: string;
  scopeType?: "global" | "partial" | "status" | "pending";
  children: ReactNode;
}) {
  return (
    <div className="settings-row">
      <div className="flex min-w-0 items-center gap-2">
        {icon ? <span className="text-[var(--chronos-muted)]">{icon}</span> : null}
        <span className="truncate font-bold">{label}</span>
        {scope ? <span className={`settings-scope-badge ${scopeType ? `badge-${scopeType}` : ""}`}>{scope}</span> : null}
      </div>
      {children}
    </div>
  );
}

function MetricRow({
  label,
  value,
  scope,
  scopeType,
}: {
  label: string;
  value: string;
  scope?: string;
  scopeType?: "global" | "partial" | "status" | "pending";
}) {
  return (
    <div className="settings-row">
      <span className="flex min-w-0 items-center gap-2 font-bold">
        <span className="truncate">{label}</span>
        {scope ? <span className={`settings-scope-badge ${scopeType ? `badge-${scopeType}` : ""}`}>{scope}</span> : null}
      </span>
      <span className="max-w-[560px] truncate text-right text-xs font-semibold text-[var(--chronos-muted)]" title={value}>
        {value}
      </span>
    </div>
  );
}

function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="settings-segmented">
      {options.map((option) => (
        <button
          className={option.value === value ? "settings-segmented-active" : ""}
          key={option.value}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  checked,
  disabled = false,
  onChange,
  t,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  t: (key: string) => string;
}) {
  return (
    <button
      aria-pressed={checked}
      className={`settings-toggle ${checked ? "settings-toggle-on" : ""}`}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span />
      {checked ? t("settings.on") : t("settings.off")}
    </button>
  );
}
