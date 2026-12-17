import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * A button that opens a section below it (Update 3). The section grows open
 * and folds shut where the browser can animate to a natural height (CSS
 * interpolate-size); elsewhere it opens at once. Closed content is hidden
 * from screen readers and the keyboard.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  open: controlled,
  onOpenChange,
  className = '',
  buttonClassName = '',
  panelClassName = '',
}: {
  /** The button text; a function gets whether the section is open. */
  summary: ReactNode | ((open: boolean) => ReactNode);
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  buttonClassName?: string;
  panelClassName?: string;
}) {
  const panelId = `${useId()}-panel`;
  const [inner, setInner] = useState(defaultOpen);
  const open = controlled ?? inner;
  const toggle = () => {
    setInner(!open);
    onOpenChange?.(!open);
  };
  return (
    <div className={className}>
      <button type="button" className={`disclosure-button ${buttonClassName}`} aria-expanded={open} aria-controls={panelId} onClick={toggle}>
        {typeof summary === 'function' ? summary(open) : summary}
        <ChevronDown className="disclosure-chevron" size={18} aria-hidden="true" />
      </button>
      <div id={panelId} className={`disclosure-panel ${panelClassName}`} data-closed={open ? undefined : ''}>
        {children}
      </div>
    </div>
  );
}
