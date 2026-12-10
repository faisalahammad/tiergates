import { Show, type Component } from 'solid-js';
import { providerIcon } from './ProviderIcon.jsx';
import { customProviderColor } from '../services/formatters.js';

/** Provider logo, or a coloured first-letter tile when the provider has none. */
const ProviderMark: Component<{ providerId: string; name: string; size?: number }> = (props) => {
  const size = () => props.size ?? 20;
  return (
    <Show
      when={providerIcon(props.providerId, size())}
      fallback={
        <span
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: `${size()}px`,
            height: `${size()}px`,
            'border-radius': '4px',
            'font-size': size() > 20 ? '12px' : '11px',
            'font-weight': '600',
            color: 'white',
            background: customProviderColor(props.name || props.providerId),
          }}
        >
          {(props.name || props.providerId).charAt(0).toUpperCase()}
        </span>
      }
    >
      <span style={`display: flex; align-items: center; width: ${size()}px; height: ${size()}px;`}>
        {providerIcon(props.providerId, size())}
      </span>
    </Show>
  );
};

export default ProviderMark;
