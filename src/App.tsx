import { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings,
  X,
  ShieldAlert,
  Fingerprint,
  Timer,
  Palette,
  Sun,
  CheckCircle2,
} from "lucide-react";
import { Header } from "./components/Header";
import { ModeTabs } from "./components/ModeTabs";
import { QuickPresets, type SecurityPresetId } from "./components/QuickPresets";
import { PasswordConfigPanel } from "./components/PasswordConfigPanel";
import { PassphraseConfigPanel } from "./components/PassphraseConfigPanel";
import { KeysConfigPanel } from "./components/KeysConfigPanel";
import { OutputList } from "./components/OutputList";
import { SecurityAnalysisPanel } from "./components/SecurityAnalysisPanel";
import { ManualAnalyzerPanel } from "./components/ManualAnalyzerPanel";
import { VaultPanel } from "./components/VaultPanel";
import { RamHistoryDrawer } from "./components/RamHistoryDrawer";
import { QrCodeModal } from "./components/QrCodeModal";
import { SplashScreen } from "./components/SplashScreen";
import { PrivacyFooter } from "./components/PrivacyFooter";
import { UiLayoutPicker } from "./components/UiLayoutPicker";
import {
  AutoClearClipboardController,
  createRuntimeClipboardAdapter,
  isTauriRuntime,
  type ClipboardTimerState,
} from "./lib/clipboard";
import {
  authenticateWithBiometrics,
  checkBiometricAvailability,
  getBiometricLockEnabled,
  setBiometricLockEnabled,
} from "./lib/biometric";
import {
  AUTO_LOCK_OPTIONS,
  autoLockDelayMs,
  getAutoLockMode,
  setAutoLockMode,
} from "./lib/autolock";
import { appendRamHistory } from "./lib/ramHistory";
import { THEMES, isLightTheme } from "./lib/themes";
import {
  applyUiLayout,
  loadSavedUiLayout,
  type UiLayoutId,
} from "./lib/uiLayout";
import {
  analyzeCustomSecret,
  generateBip39,
  generateKeys,
  generatePassphrases,
  generatePasswords,
  generatePins,
  generateRecoveryCodes,
  generateUuids,
} from "./lib/tauriBridge";
import type {
  ActiveTab,
  AutoLockMode,
  Bip39Config,
  ClipboardTtl,
  GeneratedItem,
  KeyConfig,
  KeySubMode,
  PassphraseConfig,
  PasswordConfig,
  PinConfig,
  RamHistoryEntry,
  RecoveryCodeConfig,
  SecurityAnalysis,
  ThemeId,
  UuidConfig,
  VaultConfig,
  VaultResult,
} from "./types/ciphergen";

const THEME_PREF_KEY = "ciphergen_theme_v1";

const DEFAULT_PASSWORD_CONFIG: PasswordConfig = {
  length: 24,
  uppercase: true,
  lowercase: true,
  numbers: true,
  safeSymbols: true,
  extendedSymbols: false,
  excludeAmbiguous: true,
  customExclude: "",
  count: 1,
};

const DEFAULT_PASSPHRASE_CONFIG: PassphraseConfig = {
  wordCount: 6,
  separator: "-",
  capitalization: "title",
  includeNumber: true,
  language: "es",
  count: 1,
};

const DEFAULT_PIN_CONFIG: PinConfig = {
  length: 6,
  count: 1,
};

const DEFAULT_KEY_CONFIG: KeyConfig = {
  format: "hex",
  bits: "256",
  uppercase: false,
  grouped: false,
  count: 1,
};

const DEFAULT_UUID_CONFIG: UuidConfig = {
  uppercase: false,
  hyphens: true,
  count: 1,
};

const DEFAULT_BIP39_CONFIG: Bip39Config = {
  wordCount: "24",
  language: "en",
  count: 1,
};

const DEFAULT_RECOVERY_CONFIG: RecoveryCodeConfig = {
  format: "blocks5x2",
  count: 8,
};

const DEFAULT_VAULT_CONFIG: VaultConfig = {
  masterPassword: "",
  site: "",
  login: "",
  counter: 1,
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  safeSymbols: true,
  extendedSymbols: false,
  excludeAmbiguous: true,
  customExclude: "",
};

function loadSavedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY) as ThemeId | null;
    if (
      saved === "obsidian" ||
      saved === "violet" ||
      saved === "matrix" ||
      saved === "amber" ||
      saved === "ios-light" ||
      saved === "cyber-light" ||
      saved === "liquid-dark" ||
      saved === "liquid-light"
    ) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return "obsidian";
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(loadSavedTheme);
  const [uiLayout, setUiLayout] = useState<UiLayoutId>(loadSavedUiLayout);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [autoLockedReason, setAutoLockedReason] = useState<boolean>(false);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);
  const [biometricLabel, setBiometricLabel] = useState<string>("Biometría");
  const [biometricLockEnabled, setBiometricLockState] = useState<boolean>(
    getBiometricLockEnabled
  );
  const [autoLockMode, setAutoLockModeState] =
    useState<AutoLockMode>(getAutoLockMode);

  const [activeTab, setActiveTab] = useState<ActiveTab>("password");
  const [keySubMode, setKeySubMode] = useState<KeySubMode>("bip39");
  const [batchCount, setBatchCount] = useState<number>(1);
  const [masked, setMasked] = useState<boolean>(false);
  const [clipboardTtl, setClipboardTtl] = useState<ClipboardTtl>(30);

  const [passwordConfig, setPasswordConfig] = useState<PasswordConfig>(
    DEFAULT_PASSWORD_CONFIG
  );
  const [effectiveAlphabetSize, setEffectiveAlphabetSize] = useState<
    number | undefined
  >(undefined);
  const [passphraseConfig, setPassphraseConfig] = useState<PassphraseConfig>(
    DEFAULT_PASSPHRASE_CONFIG
  );
  const [pinConfig, setPinConfig] = useState<PinConfig>(DEFAULT_PIN_CONFIG);
  const [keyConfig, setKeyConfig] = useState<KeyConfig>(DEFAULT_KEY_CONFIG);
  const [uuidConfig, setUuidConfig] = useState<UuidConfig>(DEFAULT_UUID_CONFIG);
  const [bip39Config, setBip39Config] =
    useState<Bip39Config>(DEFAULT_BIP39_CONFIG);
  const [recoveryConfig, setRecoveryConfig] = useState<RecoveryCodeConfig>(
    DEFAULT_RECOVERY_CONFIG
  );

  // Stateless Argon2id Vault state (RAM only)
  const [vaultConfig, setVaultConfig] =
    useState<VaultConfig>(DEFAULT_VAULT_CONFIG);
  const [vaultResult, setVaultResult] = useState<VaultResult | null>(null);

  const [items, setItems] = useState<GeneratedItem[]>([]);
  const [analysis, setAnalysis] = useState<SecurityAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [customSecret, setCustomSecret] = useState<string>("");
  const [customAnalysis, setCustomAnalysis] = useState<SecurityAnalysis | null>(
    null
  );

  // Ephemeral RAM-only session history
  const [ramHistory, setRamHistory] = useState<RamHistoryEntry[]>([]);
  const [historyRecording, setHistoryRecording] = useState<boolean>(true);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const historyRecordingRef = useRef<boolean>(true);

  // Offline QR modal state
  const [qrTarget, setQrTarget] = useState<{
    value: string;
    label?: string;
    entropyBits?: number;
  } | null>(null);

  const [copiedIndex, setCopiedIndex] = useState<number | "all" | null>(null);
  const [timerState, setTimerState] = useState<ClipboardTimerState>({
    remainingSeconds: 0,
    totalSeconds: 30,
    active: false,
  });

  const clipboardRef = useRef<AutoClearClipboardController | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const autoLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isNativeRust = isTauriRuntime();

  useEffect(() => {
    historyRecordingRef.current = historyRecording;
  }, [historyRecording]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", !isLightTheme(theme));
    try {
      localStorage.setItem(THEME_PREF_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    applyUiLayout(uiLayout);
  }, [uiLayout]);

  useEffect(() => {
    let active = true;
    void checkBiometricAvailability().then((status) => {
      if (!active) return;
      setBiometricAvailable(status.available);
      setBiometricLabel(status.label);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AutoClearClipboardController(
      createRuntimeClipboardAdapter(),
      (state) => setTimerState(state)
    );
    clipboardRef.current = controller;
    return () => controller.dispose();
  }, []);

  const handleToggleBiometricLock = useCallback((enabled: boolean) => {
    setBiometricLockState(enabled);
    setBiometricLockEnabled(enabled);
  }, []);

  const handleAutoLockModeChange = useCallback((mode: AutoLockMode) => {
    setAutoLockModeState(mode);
    setAutoLockMode(mode);
  }, []);

  const recordGeneratedItems = useCallback((generated: GeneratedItem[]) => {
    if (!historyRecordingRef.current || generated.length === 0) return;
    setRamHistory((prev) => appendRamHistory(prev, generated));
  }, []);

  const handleRecordVaultHistory = useCallback(
    (res: VaultResult, site: string, counter: number) => {
      if (!historyRecordingRef.current) return;
      setRamHistory((prev) =>
        appendRamHistory(prev, [
          {
            value: res.item.value,
            mode: "vaultDerived",
            entropyBits: res.item.entropyBits,
            meta: `${site} (v${counter})`,
          },
        ])
      );
    },
    []
  );

  const runGeneration = useCallback(
    async (recordInHistory = false) => {
      if (activeTab === "analyzer" || activeTab === "vault") return;
      try {
        setError(null);
        if (activeTab === "password") {
          const res = await generatePasswords({
            ...passwordConfig,
            count: batchCount,
          });
          setItems(res.items);
          setEffectiveAlphabetSize(res.effectiveAlphabetSize);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else if (activeTab === "passphrase") {
          const res = await generatePassphrases({
            ...passphraseConfig,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else if (keySubMode === "pin") {
          const res = await generatePins({
            ...pinConfig,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else if (keySubMode === "uuid") {
          const res = await generateUuids({
            ...uuidConfig,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else if (keySubMode === "bip39") {
          const res = await generateBip39({
            ...bip39Config,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else if (keySubMode === "recovery") {
          const res = await generateRecoveryCodes({
            ...recoveryConfig,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        } else {
          const format =
            keySubMode === "hex"
              ? "hex"
              : keySubMode === "base32"
              ? "base32"
              : "base64Url";
          const bits =
            format === "base32" &&
            (keyConfig.bits === "192" || keyConfig.bits === "512")
              ? "256"
              : keyConfig.bits;
          const res = await generateKeys({
            ...keyConfig,
            format,
            bits,
            count: batchCount,
          });
          setItems(res.items);
          setAnalysis(res.analysis);
          if (recordInHistory) recordGeneratedItems(res.items);
        }
        setCopiedIndex(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [
      activeTab,
      batchCount,
      bip39Config,
      keyConfig,
      keySubMode,
      passphraseConfig,
      passwordConfig,
      pinConfig,
      recordGeneratedItems,
      recoveryConfig,
      uuidConfig,
    ]
  );

  useEffect(() => {
    if (unlocked) {
      void runGeneration(false);
    }
  }, [runGeneration, unlocked]);

  useEffect(() => {
    if (!customSecret) {
      setCustomAnalysis(null);
      return;
    }
    let cancelled = false;
    void analyzeCustomSecret(customSecret).then((res) => {
      if (!cancelled) setCustomAnalysis(res);
    });
    return () => {
      cancelled = true;
    };
  }, [customSecret]);

  const handleCopyPlain = useCallback(
    async (value: string) => {
      if (!clipboardRef.current) return;
      await clipboardRef.current.copyWithAutoClear(value, clipboardTtl);
    },
    [clipboardTtl]
  );

  const handleCopyItem = useCallback(
    async (value: string, index: number) => {
      await handleCopyPlain(value);
      setCopiedIndex(index);
      const item = items[index];
      if (item) {
        recordGeneratedItems([item]);
      }
    },
    [handleCopyPlain, items, recordGeneratedItems]
  );

  const handleCopyAll = async () => {
    if (items.length === 0) return;
    const joined = items.map((i) => i.value).join("\n");
    await handleCopyPlain(joined);
    setCopiedIndex("all");
    recordGeneratedItems(items);
  };

  const handleClearClipboard = useCallback(async () => {
    if (!clipboardRef.current) return;
    await clipboardRef.current.clearNow();
    setCopiedIndex(null);
  }, []);

  const handlePanicWipe = useCallback(async () => {
    setItems([]);
    setCustomSecret("");
    setCustomAnalysis(null);
    setVaultConfig((prev) => ({ ...prev, masterPassword: "" }));
    setVaultResult(null);
    setRamHistory([]);
    setQrTarget(null);
    setHistoryOpen(false);
    await handleClearClipboard();
  }, [handleClearClipboard]);

  const handleLockNow = useCallback(
    async (fromAutoLock = false) => {
      await handlePanicWipe();
      setAutoLockedReason(fromAutoLock);
      setUnlocked(false);
    },
    [handlePanicWipe]
  );

  // Always destroy ephemeral RAM history immediately when minimizing, backgrounding, or closing the app
  useEffect(() => {
    const wipeEphemeralRam = () => {
      setRamHistory([]);
      setHistoryOpen(false);
      setQrTarget(null);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        wipeEphemeralRam();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", wipeEphemeralRam);
    window.addEventListener("beforeunload", wipeEphemeralRam);
    document.addEventListener("freeze", wipeEphemeralRam);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", wipeEphemeralRam);
      window.removeEventListener("beforeunload", wipeEphemeralRam);
      document.removeEventListener("freeze", wipeEphemeralRam);
    };
  }, []);

  // Auto-lock on minimize / background (desktop minimize + mobile background)
  useEffect(() => {
    if (!unlocked) return;
    const delayMs = autoLockDelayMs(autoLockMode);
    if (delayMs === null) return;

    const clearPending = () => {
      if (autoLockTimerRef.current !== null) {
        clearTimeout(autoLockTimerRef.current);
        autoLockTimerRef.current = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
        clearPending();
        if (delayMs === 0) {
          void handleLockNow(true);
        } else {
          autoLockTimerRef.current = setTimeout(() => {
            if (document.visibilityState === "hidden") {
              void handleLockNow(true);
            }
          }, delayMs);
        }
      } else {
        clearPending();
        if (
          hiddenAtRef.current !== null &&
          Date.now() - hiddenAtRef.current >= delayMs
        ) {
          hiddenAtRef.current = null;
          void handleLockNow(true);
        } else {
          hiddenAtRef.current = null;
        }
      }
    };

    const onPageHide = () => {
      if (delayMs === 0) {
        void handleLockNow(true);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearPending();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [autoLockMode, handleLockNow, unlocked]);

  const handlePreset = (preset: SecurityPresetId) => {
    if (preset === "daily") {
      setActiveTab("password");
      setBatchCount(1);
      setPasswordConfig({
        length: 20,
        uppercase: true,
        lowercase: true,
        numbers: true,
        safeSymbols: true,
        extendedSymbols: false,
        excludeAmbiguous: true,
        customExclude: "",
        count: 1,
      });
    } else if (preset === "masterVault") {
      setActiveTab("passphrase");
      setBatchCount(1);
      setPassphraseConfig({
        wordCount: 7,
        separator: "-",
        capitalization: "title",
        includeNumber: true,
        language: "es",
        count: 1,
      });
    } else if (preset === "postQuantum") {
      setActiveTab("password");
      setBatchCount(1);
      setPasswordConfig({
        length: 44,
        uppercase: true,
        lowercase: true,
        numbers: true,
        safeSymbols: true,
        extendedSymbols: true,
        excludeAmbiguous: false,
        customExclude: "",
        count: 1,
      });
    } else if (preset === "bip39Seed") {
      setActiveTab("keys");
      setKeySubMode("bip39");
      setBatchCount(1);
      setBip39Config({
        wordCount: "24",
        language: "en",
        count: 1,
      });
    } else if (preset === "apiBase64Url") {
      setActiveTab("keys");
      setKeySubMode("base64Url");
      setBatchCount(1);
      setKeyConfig({
        format: "base64Url",
        bits: "256",
        uppercase: false,
        grouped: false,
        count: 1,
      });
    } else if (preset === "recoveryKit") {
      setActiveTab("keys");
      setKeySubMode("recovery");
      setBatchCount(8);
      setRecoveryConfig({
        format: "blocks5x2",
        count: 8,
      });
    }
  };

  useEffect(() => {
    if (!unlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        void runGeneration(true);
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "c" &&
        items.length > 0
      ) {
        e.preventDefault();
        void handleCopyItem(items[0].value, 0);
      } else if (e.key === "Escape" && settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
      } else if (e.key === "Escape" && !isEditable && !qrTarget) {
        e.preventDefault();
        void handlePanicWipe();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCopyItem, handlePanicWipe, items, qrTarget, runGeneration, settingsOpen, unlocked]);

  if (!unlocked) {
    return (
      <SplashScreen
        biometricAvailable={biometricAvailable}
        biometricLabel={biometricLabel}
        biometricLockEnabled={biometricLockEnabled}
        autoLockedReason={autoLockedReason}
        onUnlockBiometric={() =>
          authenticateWithBiometrics("Desbloquear CipherGenX")
        }
        onEnter={() => {
          setAutoLockedReason(false);
          setUnlocked(true);
        }}
        onToggleBiometricLock={handleToggleBiometricLock}
      />
    );
  }

  return (
    <div className="cyber-bg safe-area-pad min-h-screen w-full">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <Header
          theme={theme}
          onThemeChange={setTheme}
          isNativeRust={isNativeRust}
          onPanicWipe={handlePanicWipe}
          biometricAvailable={biometricAvailable}
          biometricLabel={biometricLabel}
          biometricLockEnabled={biometricLockEnabled}
          onToggleBiometricLock={handleToggleBiometricLock}
          onLockNow={() => void handleLockNow(false)}
          autoLockMode={autoLockMode}
          onAutoLockModeChange={handleAutoLockModeChange}
          historyCount={ramHistory.length}
          historyOpen={historyOpen}
          onToggleHistory={() => setHistoryOpen((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {historyOpen && (
          <RamHistoryDrawer
            entries={ramHistory}
            recording={historyRecording}
            onToggleRecording={() => setHistoryRecording((r) => !r)}
            onCopy={(val) => void handleCopyPlain(val)}
            onShowQr={(value, label, entropyBits) =>
              setQrTarget({ value, label, entropyBits })
            }
            onRemoveEntry={(id) =>
              setRamHistory((prev) => prev.filter((e) => e.id !== id))
            }
            onClearAll={() => setRamHistory([])}
            onClose={() => setHistoryOpen(false)}
          />
        )}

        <div className="space-y-3">
          <ModeTabs activeTab={activeTab} onChange={setActiveTab} uiLayout={uiLayout} />
          {activeTab !== "analyzer" && activeTab !== "vault" && (
            <QuickPresets onSelect={handlePreset} uiLayout={uiLayout} />
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {activeTab === "analyzer" ? (
          <ManualAnalyzerPanel
            secret={customSecret}
            onSecretChange={setCustomSecret}
            analysis={customAnalysis}
          />
        ) : activeTab === "vault" ? (
          <VaultPanel
            config={vaultConfig}
            onChange={setVaultConfig}
            result={vaultResult}
            onResult={setVaultResult}
            onCopy={(val) => void handleCopyPlain(val)}
            onShowQr={(value, label, entropyBits) =>
              setQrTarget({ value, label, entropyBits })
            }
            onRecordHistory={handleRecordVaultHistory}
          />
        ) : (
          <>
            <OutputList
              items={items}
              batchCount={batchCount}
              onBatchCountChange={setBatchCount}
              masked={masked}
              onToggleMask={() => setMasked((m) => !m)}
              clipboardTtl={clipboardTtl}
              onClipboardTtlChange={setClipboardTtl}
              timerState={timerState}
              copiedIndex={copiedIndex}
              onCopyItem={handleCopyItem}
              onCopyPlain={(val) => void handleCopyPlain(val)}
              onCopyAll={handleCopyAll}
              onClearClipboard={handleClearClipboard}
              onRegenerate={() => void runGeneration(true)}
              onShowQr={(value, label, entropyBits) =>
                setQrTarget({ value, label, entropyBits })
              }
              uiLayout={uiLayout}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="cyber-panel rounded-2xl p-4 sm:p-5 lg:col-span-6">
                <h2 className="mb-4 text-sm font-bold tracking-tight text-slate-200">
                  {activeTab === "password"
                    ? "Parámetros de Contraseña"
                    : activeTab === "passphrase"
                    ? "Parámetros de Frase Diceware (ES / EN)"
                    : "Parámetros de Llaves, BIP-39 y Tokens"}
                </h2>

                {activeTab === "password" && (
                  <PasswordConfigPanel
                    config={passwordConfig}
                    onChange={setPasswordConfig}
                    effectiveAlphabetSize={effectiveAlphabetSize}
                  />
                )}

                {activeTab === "passphrase" && (
                  <PassphraseConfigPanel
                    config={passphraseConfig}
                    onChange={setPassphraseConfig}
                  />
                )}

                {activeTab === "keys" && (
                  <KeysConfigPanel
                    subMode={keySubMode}
                    onSubModeChange={setKeySubMode}
                    pinConfig={pinConfig}
                    onPinChange={setPinConfig}
                    keyConfig={keyConfig}
                    onKeyChange={setKeyConfig}
                    uuidConfig={uuidConfig}
                    onUuidChange={setUuidConfig}
                    bip39Config={bip39Config}
                    onBip39Change={setBip39Config}
                    recoveryConfig={recoveryConfig}
                    onRecoveryChange={setRecoveryConfig}
                    onBatchCountChange={setBatchCount}
                  />
                )}
              </section>

              <div className="lg:col-span-6">
                {analysis && (
                  <SecurityAnalysisPanel
                    analysis={analysis}
                    customSecret={customSecret}
                    onCustomSecretChange={setCustomSecret}
                    customAnalysis={customAnalysis}
                  />
                )}
              </div>
            </div>
          </>
        )}

        <PrivacyFooter />
      </div>

      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setSettingsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Ajustes de CipherGenX"
        >
          <div
            className="cyber-panel max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    background: "var(--accent-glow)",
                    border: "1px solid var(--border-accent)",
                  }}
                >
                  <Settings className="h-4.5 w-4.5" style={{ color: "var(--accent)" }} />
                </div>
                <div>
                  <h2 className="text-base font-bold">Ajustes de CipherGenX</h2>
                  <p className="text-[11px] text-slate-400">
                    Multi-UI independiente, temas Liquid Glass y seguridad offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Cerrar ajustes"
                className="cyber-elevated flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Independent Multi-UI Layout Picker */}
              <UiLayoutPicker value={uiLayout} onChange={setUiLayout} />

              {/* Theme Picker (all 8 themes incl. Liquid Glass Dark & Light) */}
              <div className="space-y-2.5 border-t border-white/10 pt-4">
                <h3 className="flex items-center gap-2 text-xs font-bold">
                  <Palette className="h-4 w-4" style={{ color: "var(--accent)" }} />
                  Tema de Color (independiente de la Interfaz)
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {THEMES.map((t) => {
                    const active = t.id === theme;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? "border-cyan-400 bg-cyan-500/15"
                            : "cyber-elevated hover:border-cyan-400/40"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gradient-to-br ${t.swatch}`}
                        >
                          {t.isLight && <Sun className="h-3 w-3 text-slate-800" />}
                        </span>
                        <span className="truncate">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Security & Clipboard */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <h3 className="flex items-center gap-2 text-xs font-bold">
                  <ShieldAlert className="h-4 w-4 text-emerald-400" />
                  Seguridad y Portapapeles
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="cyber-elevated rounded-2xl p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Timer className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                      Auto-limpieza de portapapeles
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([15, 30, 60] as const).map((ttl) => (
                        <button
                          key={ttl}
                          type="button"
                          onClick={() => setClipboardTtl(ttl)}
                          className={`h-9 rounded-xl font-mono text-xs font-bold transition ${
                            clipboardTtl === ttl
                              ? "btn-accent-text"
                              : "border border-white/10 bg-white/5 text-slate-300 hover:text-white"
                          }`}
                          style={
                            clipboardTtl === ttl
                              ? { backgroundColor: "var(--accent)" }
                              : undefined
                          }
                        >
                          {ttl}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="cyber-elevated rounded-2xl p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5 text-emerald-400" />
                      Auto-bloqueo al minimizar
                    </div>
                    <select
                      aria-label="Auto-bloqueo al minimizar (ajustes)"
                      value={autoLockMode}
                      onChange={(e) =>
                        handleAutoLockModeChange(e.target.value as AutoLockMode)
                      }
                      className="h-9 w-full rounded-xl border border-white/10 bg-slate-900/80 px-2.5 text-xs font-semibold text-slate-100 outline-none"
                    >
                      {AUTO_LOCK_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {biometricAvailable && (
                  <button
                    type="button"
                    onClick={() => handleToggleBiometricLock(!biometricLockEnabled)}
                    className="cyber-elevated flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-xs font-semibold transition hover:border-cyan-400/50"
                  >
                    <span className="flex items-center gap-2">
                      <Fingerprint
                        className="h-4 w-4"
                        style={{ color: "var(--accent)" }}
                      />
                      Bloqueo biométrico ({biometricLabel})
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        biometricLockEnabled
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-700/60 text-slate-400"
                      }`}
                    >
                      {biometricLockEnabled ? "ACTIVO" : "INACTIVO"}
                    </span>
                  </button>
                )}
              </div>

              {/* Sync Badge Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  CipherGenX v1.2.1 · Synced with CipherOne v1.8.0
                </span>
                <span className="font-mono text-[10px] text-emerald-200/80">
                  100% Offline • Zero Telemetry
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <QrCodeModal
        value={qrTarget?.value ?? null}
        label={qrTarget?.label}
        entropyBits={qrTarget?.entropyBits}
        onClose={() => setQrTarget(null)}
        onCopy={(val) => void handleCopyPlain(val)}
      />
    </div>
  );
}
