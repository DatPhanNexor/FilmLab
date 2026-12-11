import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrencyVnd } from '../../utils/format';
import type { LabServicePackage } from '../../types/domain';

export interface FormatSelectorDeckProps {
  /** Services of the currently selected lab (authoritative lab data; never invented here). */
  services: readonly LabServicePackage[];
  /** Currently selected `labServiceId` (single source of truth stays in react-hook-form). */
  selectedServiceId: string;
  onSelect: (serviceId: string) => void;
  /** Unique prefix so several rolls can render their own deck with distinct radio groups. */
  namePrefix: string;
}

function unique<T>(values: readonly T[]): T[] {
  return Array.from(new Set(values));
}

function FilmFormatArt({ format }: { format: string }) {
  const uid = useId().replace(/:/g, '');
  const is120 = format === '120';
  return (
    <svg className="fl-deck-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b7686" />
          <stop offset="0.35" stopColor="#e8edf3" />
          <stop offset="0.7" stopColor="#9aa5b4" />
          <stop offset="1" stopColor="#566072" />
        </linearGradient>
        <linearGradient id={`${uid}-amber`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a1560d" />
          <stop offset="0.45" stopColor="#e39a2e" />
          <stop offset="1" stopColor="#8c4a0b" />
        </linearGradient>
        <linearGradient id={`${uid}-paper`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0b1219" />
          <stop offset="0.5" stopColor="#25303d" />
          <stop offset="1" stopColor="#0b1219" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="20" ry="3" fill="rgba(7,20,33,0.22)" />
      {is120 ? (
        <g>
          <rect x="9" y="14" width="46" height="5" rx="2.5" fill={`url(#${uid}-metal)`} />
          <rect x="9" y="45" width="46" height="5" rx="2.5" fill={`url(#${uid}-metal)`} />
          <rect x="14" y="19" width="36" height="26" fill={`url(#${uid}-paper)`} />
          <rect x="14" y="30" width="36" height="4" fill="#e6ecf2" opacity="0.92" />
          <rect x="45" y="19" width="5" height="26" fill="#e6ecf2" opacity="0.18" />
          <rect x="28" y="10" width="8" height="5" rx="1.5" fill="#1b2430" />
          <rect x="28" y="49" width="8" height="5" rx="1.5" fill="#1b2430" />
        </g>
      ) : (
        <g>
          <rect x="29" y="6" width="6" height="8" rx="1.5" fill="#1b2430" />
          <rect x="17" y="12" width="30" height="6" rx="3" fill="#0d141c" />
          <rect x="18" y="17" width="28" height="30" fill={`url(#${uid}-amber)`} />
          <rect x="18" y="22" width="28" height="4" fill="#0369a1" />
          <rect x="22" y="30" width="14" height="3" rx="1" fill="#071421" opacity="0.85" />
          <rect x="22" y="36" width="9" height="4" rx="1" fill="#071421" opacity="0.85" />
          <rect x="17" y="46" width="30" height="6" rx="3" fill="#0d141c" />
          <rect x="38" y="30" width="6" height="10" fill="#d4dae2" opacity="0.9" />
        </g>
      )}
    </svg>
  );
}

interface DeckOptionProps {
  groupName: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}

function DeckOption({ groupName, value, checked, onChange, children }: DeckOptionProps) {
  return (
    <label className="fl-deck-option" data-checked={checked ? 'true' : 'false'}>
      <input
        type="radio"
        className="sr-only"
        name={groupName}
        value={value}
        checked={checked}
        onChange={onChange}
      />
      {children}
    </label>
  );
}

/**
 * Tactile film format / process / scan selector. It is a pure presentation layer over the
 * lab's real service list: every option exists in `services`, selection resolves to a real
 * `labServiceId`, and pricing/snapshots remain owned by the booking form and store.
 * Native radio inputs keep full keyboard (arrow keys) and touch accessibility.
 */
export function FormatSelectorDeck({
  services,
  selectedServiceId,
  onSelect,
  namePrefix,
}: FormatSelectorDeckProps) {
  const { t, i18n } = useTranslation(['labs', 'common']);
  const selected = services.find((s) => s.id === selectedServiceId) ?? services[0];
  if (!selected) return null;

  const formats = unique(services.map((s) => s.filmFormat));
  const sameFormat = services.filter((s) => s.filmFormat === selected.filmFormat);
  const processes = unique(sameFormat.map((s) => s.processType));
  const scanVariants = sameFormat.filter((s) => s.processType === selected.processType);

  const pickFormat = (format: string) => {
    const candidates = services.filter((s) => s.filmFormat === format);
    const next =
      candidates.find(
        (s) => s.processType === selected.processType && s.scanResolution === selected.scanResolution,
      ) ??
      candidates.find((s) => s.processType === selected.processType) ??
      candidates[0];
    if (next) onSelect(next.id);
  };

  const pickProcess = (process: string) => {
    const candidates = sameFormat.filter((s) => s.processType === process);
    const next = candidates.find((s) => s.scanResolution === selected.scanResolution) ?? candidates[0];
    if (next) onSelect(next.id);
  };

  const formatLabel = (format: string) => (format === '120' ? t('labs:formatMedium') : format);

  return (
    <div className="fl-deck" data-testid="format-selector-deck">
      <fieldset className="fl-deck-group">
        <legend>{t('labs:filmFormat')}</legend>
        <div className="fl-deck-row">
          {formats.map((format) => (
            <DeckOption
              key={format}
              groupName={`${namePrefix}-format`}
              value={format}
              checked={selected.filmFormat === format}
              onChange={() => pickFormat(format)}
            >
              <FilmFormatArt format={format} />
              <span className="fl-deck-option-title">{formatLabel(format)}</span>
            </DeckOption>
          ))}
        </div>
      </fieldset>

      <fieldset className="fl-deck-group">
        <legend>{t('labs:processType')}</legend>
        <div className="fl-deck-row">
          {processes.map((process) => (
            <DeckOption
              key={process}
              groupName={`${namePrefix}-process`}
              value={process}
              checked={selected.processType === process}
              onChange={() => pickProcess(process)}
            >
              <span className="fl-deck-option-title">{process}</span>
            </DeckOption>
          ))}
        </div>
      </fieldset>

      {scanVariants.length > 1 && (
        <fieldset className="fl-deck-group">
          <legend>{t('labs:scanResolution')}</legend>
          <div className="fl-deck-row">
            {scanVariants.map((variant) => (
              <DeckOption
                key={variant.id}
                groupName={`${namePrefix}-scan`}
                value={variant.id}
                checked={selected.id === variant.id}
                onChange={() => onSelect(variant.id)}
              >
                <span className="fl-deck-option-title">
                  {t(`labs:scanResolutions.${variant.scanResolution}`, { defaultValue: variant.scanResolution })}
                </span>
                <span className="fl-deck-option-meta">{formatCurrencyVnd(variant.priceVnd, i18n.language)}</span>
              </DeckOption>
            ))}
          </div>
        </fieldset>
      )}

      <p className="fl-deck-summary" aria-live="polite">
        <strong>{selected.name}</strong>
        <span>
          {formatCurrencyVnd(selected.priceVnd, i18n.language)} · {selected.turnaroundHours} {t('common:hours')}
        </span>
      </p>
    </div>
  );
}
