'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import styles from './BenefitFilterSelect.module.css';

type Option = { value: string; label: string };

interface BenefitFilterSelectProps {
  label: string;
  ariaLabel: string;
  value: string;
  options: Option[];
  disabled?: boolean;
  onChange: (value: string) => void;
}

export default function BenefitFilterSelect({
  label,
  ariaLabel,
  value,
  options,
  disabled = false,
  onChange,
}: BenefitFilterSelectProps) {
  const id = useId().replaceAll(':', '');
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typeaheadRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });
  const keyboardNavigationRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const selectedOption = options.find((option) => option.value === value) ?? options[0];
  const optionId = (index: number) => `${id}-option-${index}`;

  const close = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, []);

  const openMenu = () => {
    if (disabled || options.length === 0 || !triggerRef.current) return;
    setActiveIndex(selectedIndex);
    keyboardNavigationRef.current = false;
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: PointerEvent | FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) close();
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('focusin', handleOutside, true);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('focusin', handleOutside, true);
    };
  }, [close, open]);

  useEffect(() => {
    if (!open || !keyboardNavigationRef.current || activeIndex < 0 || !listRef.current) return;
    const option = listRef.current.querySelectorAll<HTMLElement>('[role="option"]')[activeIndex];
    if (!option) return;
    const list = listRef.current;
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }
  }, [activeIndex, open]);

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    const key = event.key;
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      event.preventDefault();
      if (!open) openMenu();
      keyboardNavigationRef.current = true;
      if (key === 'Home') setActiveIndex(0);
      else if (key === 'End') setActiveIndex(options.length - 1);
      else if (open) setActiveIndex((current) => (current + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
      return;
    }
    if (key === 'Escape' && open) {
      event.preventDefault();
      close();
      return;
    }
    if (key === 'Tab' && open) {
      close();
      return;
    }
    if ((key === 'Enter' || key === ' ') && open) {
      event.preventDefault();
      commit(activeIndex >= 0 ? activeIndex : selectedIndex);
      return;
    }
    if ((key === 'Enter' || key === ' ') && !open) {
      event.preventDefault();
      openMenu();
      return;
    }
    if (key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      const prefix = now - typeaheadRef.current.time < 700 ? typeaheadRef.current.value + key : key;
      typeaheadRef.current = { value: prefix, time: now };
      const start = open ? Math.max(activeIndex, 0) : selectedIndex;
      const match = Array.from({ length: options.length }, (_, offset) => (start + offset) % options.length)
        .find((index) => options[index]?.label.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase()));
      if (match !== undefined) {
        if (!open) openMenu();
        keyboardNavigationRef.current = true;
        setActiveIndex(match);
      }
    }
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        data-filtered={value !== ''}
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-listbox` : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className={styles.text}>
          <span className={styles.label}>{label}</span>
          <span className={styles.value}>{value === '' ? '전체' : selectedOption?.label ?? '전체'}</span>
        </span>
        <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open ? (
        <div
          id={`${id}-listbox`}
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel}
          className={styles.listbox}
        >
          <div role="presentation" className={styles.mobileHeading}>{label}</div>
          {options.map((option, index) => (
            <div
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={option.value === value}
              className={`${styles.option} ${activeIndex === index ? styles.active : ''}`}
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onPointerMove={() => setActiveIndex(index)}
              onClick={() => commit(index)}
            >
              <span>{option.label}</span>
              {option.value === value ? (
                <svg className={styles.check} viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m3.5 8.2 3 3 6-6" />
                </svg>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
