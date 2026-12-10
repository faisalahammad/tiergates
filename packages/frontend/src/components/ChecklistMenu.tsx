import { For, Show, createSignal, onCleanup, onMount, type Component } from 'solid-js';
import '../styles/analytics-overview.css';

export interface ChecklistMenuProps {
  /** Button text. */
  label: string;
  /** Accessible name of the open menu. */
  menuLabel: string;
  items: ReadonlyArray<{ key: string; label: string }>;
  checked: (key: string) => boolean;
  onToggle: (key: string, on: boolean) => void;
  onReset: () => void;
}

/** Button that opens a list of on/off checkboxes with a reset link. */
const ChecklistMenu: Component<ChecklistMenuProps> = (props) => {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  const onDocClick = (e: MouseEvent) => {
    if (root && !root.contains(e.target as Node)) setOpen(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
  };
  onMount(() => {
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
  });
  onCleanup(() => {
    document.removeEventListener('mousedown', onDocClick);
    document.removeEventListener('keydown', onKey);
  });
  return (
    <div class="overview-customize" ref={root}>
      <button
        type="button"
        class="btn btn--outline btn--sm"
        aria-expanded={open()}
        aria-haspopup="true"
        onClick={() => setOpen(!open())}
      >
        {props.label}
      </button>
      <Show when={open()}>
        <div class="overview-customize__menu" role="group" aria-label={props.menuLabel}>
          <For each={props.items}>
            {(item) => (
              <label class="overview-customize__item">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={props.checked(item.key)}
                  onChange={(e) => props.onToggle(item.key, e.currentTarget.checked)}
                />
              </label>
            )}
          </For>
          <button type="button" class="overview-customize__reset" onClick={() => props.onReset()}>
            Reset to default
          </button>
        </div>
      </Show>
    </div>
  );
};

export default ChecklistMenu;
