import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search } from "lucide-react";

export type SelectAccent = "violet" | "emerald" | "amber" | "sky" | "rose";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  searchText?: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  accent?: SelectAccent;
  icon?: React.ReactNode;
  size?: "sm" | "md";
}

const ACCENT_STYLES: Record<
  SelectAccent,
  {
    openBorder: string;
    hoverBorder: string;
    activeItem: string;
    check: string;
    chevronOpen: string;
  }
> = {
  violet: {
    openBorder: "border-violet-500 ring-2 ring-violet-500/20",
    hoverBorder: "hover:border-violet-500/40",
    activeItem: "bg-violet-500/15 text-violet-200 font-semibold",
    check: "text-violet-400",
    chevronOpen: "text-violet-400 rotate-180",
  },
  sky: {
    openBorder: "border-sky-500 ring-2 ring-sky-500/20",
    hoverBorder: "hover:border-sky-500/40",
    activeItem: "bg-sky-500/15 text-sky-200 font-semibold",
    check: "text-sky-400",
    chevronOpen: "text-sky-400 rotate-180",
  },
  emerald: {
    openBorder: "border-emerald-500 ring-2 ring-emerald-500/20",
    hoverBorder: "hover:border-emerald-500/40",
    activeItem: "bg-emerald-500/15 text-emerald-200 font-semibold",
    check: "text-emerald-400",
    chevronOpen: "text-emerald-400 rotate-180",
  },
  amber: {
    openBorder: "border-amber-500 ring-2 ring-amber-500/20",
    hoverBorder: "hover:border-amber-500/40",
    activeItem: "bg-amber-500/15 text-amber-200 font-semibold",
    check: "text-amber-400",
    chevronOpen: "text-amber-400 rotate-180",
  },
  rose: {
    openBorder: "border-rose-500 ring-2 ring-rose-500/20",
    hoverBorder: "hover:border-rose-500/40",
    activeItem: "bg-rose-500/15 text-rose-200 font-semibold",
    check: "text-rose-400",
    chevronOpen: "text-rose-400 rotate-180",
  },
};

export function Select({
  value,
  onChange,
  options,
  className = "",
  disabled = false,
  placeholder = "Seleccionar...",
  searchable = false,
  searchPlaceholder = "Buscar opción...",
  accent = "violet",
  icon,
  size = "md",
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({
    top: 0,
    left: 0,
    width: 0,
    openUp: false,
  });

  const selectRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const styles = ACCENT_STYLES[accent];
  const enableSearch = searchable || options.length > 10;

  const filteredOptions = useMemo(() => {
    if (!enableSearch || !query.trim()) return options;
    const q = query.toLowerCase().trim();
    return options.filter((opt) => {
      const text =
        opt.searchText ??
        (typeof opt.label === "string" ? opt.label : String(opt.value));
      return text.toLowerCase().includes(q);
    });
  }, [options, query, enableSearch]);

  const updatePosition = useCallback(() => {
    if (!selectRef.current) return;
    const rect = selectRef.current.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 160);
    const estimatedMenuHeight =
      Math.min(options.length * 36 + 16, 260) + (enableSearch ? 44 : 0);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;
    const clampedLeft = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - menuWidth - 8),
    );

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width: menuWidth,
      openUp,
    });
  }, [options.length, enableSearch]);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      return;
    }
    updatePosition();
    if (enableSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        selectRef.current &&
        !selectRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition, enableSearch]);

  return (
    <div className={`relative ${className}`} ref={selectRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full rounded-xl text-left text-white focus:outline-none transition-all border flex items-center justify-between gap-2 ${
          size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2.5 text-sm"
        } ${
          disabled
            ? "opacity-45 cursor-not-allowed bg-[#0A0A10]/60 border-white/[0.06]"
            : isOpen
              ? `bg-[#0D0D15] ${styles.openBorder}`
              : `bg-[#0A0A10] border-white/10 ${styles.hoverBorder} hover:bg-[#0E0E16]`
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
          {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
          <span
            className={`truncate ${selectedOption ? "text-white font-medium" : "text-slate-500"}`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? styles.chevronOpen : "text-slate-400"
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            data-ui-portal="select"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
            }}
            className="z-[1000] bg-[#0E0E16] border border-white/12 rounded-xl shadow-2xl overflow-hidden"
          >
            {enableSearch && (
              <div className="p-2 border-b border-white/[0.08] bg-[#0A0A10]">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-8 pr-2.5 py-1.5 bg-[#13131D] border border-white/10 rounded-lg text-xs text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
            <ul className="max-h-60 overflow-y-auto custom-scrollbar p-1 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <li className="px-3 py-3 text-xs text-slate-500 text-center">
                  Sin coincidencias
                </li>
              ) : (
                filteredOptions.map((option) => {
                  const isSelected = value === option.value;
                  return (
                    <li key={option.value}>
                      <button
                        type="button"
                        disabled={option.disabled}
                        onClick={() => {
                          if (!option.disabled) {
                            onChange(option.value);
                            setIsOpen(false);
                          }
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 ${
                          option.disabled
                            ? "opacity-40 cursor-not-allowed text-slate-500"
                            : isSelected
                              ? styles.activeItem
                              : "text-slate-200 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="truncate">{option.label}</span>
                        {isSelected && (
                          <Check className={`w-3.5 h-3.5 shrink-0 ${styles.check}`} />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
