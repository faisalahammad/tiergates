import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getInstanceSettings = vi.fn();
const updateInstanceSettings = vi.fn();
const toastSuccess = vi.fn();
vi.mock('../../src/services/api/admin.js', () => ({
  getInstanceSettings: (...args: unknown[]) => getInstanceSettings(...args),
  updateInstanceSettings: (...args: unknown[]) => updateInstanceSettings(...args),
}));
vi.mock('../../src/services/toast-store.js', () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args) },
}));
vi.mock('@solidjs/meta', () => ({ Title: () => null }));
const resetSetupStatus = vi.fn();
vi.mock('../../src/services/setup-status.js', () => ({
  resetSetupStatus: () => resetSetupStatus(),
}));

import InstanceSettings from '../../src/pages/InstanceSettings';
import { setTimeFormat, timeFormat } from '../../src/services/time-format';

const saved = {
  signupEnabled: true,
  logRetentionDays: null,
  timeFormat: '24h',
  concurrencyMax: null,
  rateMaxRequests: null,
  ipRateMaxRequests: null,
  proxyLimitDefaults: { concurrencyMax: 100, rateMaxRequests: 1000, ipRateMaxRequests: 2000 },
};

describe('InstanceSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getInstanceSettings.mockResolvedValue(saved);
    setTimeFormat('24h');
  });
  afterEach(cleanup);

  const ready = async () => {
    const view = render(() => <InstanceSettings />);
    const toggle = view.getByRole('switch');
    await waitFor(() => expect(toggle.hasAttribute('disabled')).toBe(false));
    const [select, clock] = [...view.container.querySelectorAll('select')] as HTMLSelectElement[];
    const button = view.container.querySelector('button[type="submit"]') as HTMLButtonElement;
    const choose = (el: HTMLSelectElement, value: string) => {
      el.value = value;
      fireEvent.change(el);
    };
    return { ...view, toggle, select: select!, clock: clock!, button, choose };
  };

  it('shows the current settings', async () => {
    const { toggle, select, container } = await ready();
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(select.value).toBe('forever');
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Keep forever',
      '1 day',
      '7 days',
      '15 days',
      '30 days',
      '60 days',
      '90 days',
    ]);
    expect(container.textContent).toContain('Only the super admin can see this page');
  });

  it('shows a stored retention window', async () => {
    getInstanceSettings.mockResolvedValue({ ...saved, signupEnabled: false, logRetentionDays: 30 });
    const { toggle, select } = await ready();
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(select.value).toBe('30');
  });

  it('saves nothing until the button is pressed', async () => {
    const { toggle, button, queryByText } = await ready();
    expect(button.disabled).toBe(true);
    expect(queryByText('Unsaved changes')).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(button.disabled).toBe(false);
    expect(queryByText('Unsaved changes')).not.toBeNull();
    expect(updateInstanceSettings).not.toHaveBeenCalled();

    // Putting it back leaves nothing to save.
    fireEvent.click(toggle);
    expect(button.disabled).toBe(true);
  });

  it('saves every changed setting at once and applies the clock', async () => {
    updateInstanceSettings.mockResolvedValue({
      ...saved,
      signupEnabled: false,
      timeFormat: '12h',
    });
    const { toggle, clock, button, choose, queryByText } = await ready();
    fireEvent.click(toggle);
    choose(clock, '12h');
    fireEvent.click(button);

    expect(updateInstanceSettings).toHaveBeenCalledWith({
      signupEnabled: false,
      timeFormat: '12h',
    });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Settings saved'));
    expect(timeFormat()).toBe('12h');
    expect(resetSetupStatus).toHaveBeenCalled();
    await waitFor(() => expect(queryByText('Unsaved changes')).toBeNull());
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('locks the form while a save is running', async () => {
    let finish: (value: unknown) => void = () => undefined;
    updateInstanceSettings.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { toggle, button } = await ready();
    fireEvent.click(toggle);
    fireEvent.click(button);
    expect(button.textContent).toContain('Saving');
    expect(button.disabled).toBe(true);
    expect(toggle.hasAttribute('disabled')).toBe(true);
    finish({ ...saved, signupEnabled: false });
    await waitFor(() => expect(toggle.hasAttribute('disabled')).toBe(false));
  });

  it('warns before shortening retention, and sends null for keep forever', async () => {
    getInstanceSettings.mockResolvedValue({ ...saved, logRetentionDays: 30 });
    updateInstanceSettings.mockResolvedValue(saved);
    const { select, button, choose, queryByRole } = await ready();
    expect(queryByRole('alert')).toBeNull();

    choose(select, '7');
    expect(queryByRole('alert')!.textContent).toContain(
      'delete recorded request and response bodies older than 7 days',
    );
    choose(select, '90');
    expect(queryByRole('alert')).toBeNull();
    choose(select, 'forever');
    expect(queryByRole('alert')).toBeNull();

    fireEvent.click(button);
    expect(updateInstanceSettings).toHaveBeenCalledWith({ logRetentionDays: null });
  });

  it('warns when moving from keep forever to a window', async () => {
    const { select, choose, queryByRole } = await ready();
    choose(select, '1');
    expect(queryByRole('alert')!.textContent).toContain('older than 1 day');
  });

  it('keeps the edits when the save fails', async () => {
    updateInstanceSettings.mockRejectedValue(new Error('nope'));
    const { toggle, button } = await ready();
    fireEvent.click(toggle);
    fireEvent.click(button);
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(timeFormat()).toBe('24h');
  });

  it('explains the page is for the super admin when the backend refuses', async () => {
    getInstanceSettings.mockRejectedValue(new Error('Forbidden'));
    const { findByText, queryByRole } = render(() => <InstanceSettings />);
    expect(await findByText('Not available')).toBeDefined();
    expect(queryByRole('switch')).toBeNull();
  });

  describe('gateway limits', () => {
    const limitInput = (container: HTMLElement, key: string) =>
      container.querySelector(`#limit-${key}`) as HTMLInputElement;
    const type = (el: HTMLInputElement, value: string) => {
      el.value = value;
      fireEvent.input(el);
    };

    it('shows the defaults as placeholders and the note on higher limits', async () => {
      const { container } = await ready();
      const concurrency = limitInput(container, 'concurrencyMax');
      expect(concurrency.value).toBe('');
      expect(concurrency.placeholder).toBe('100');
      expect(limitInput(container, 'ipRateMaxRequests').placeholder).toBe('2000');
      expect(container.textContent).toContain('Leave empty to use the default (1,000).');
      expect(container.textContent).toContain('What higher limits mean.');
      expect(container.textContent).toContain('within 10 seconds');
    });

    it('shows a saved limit', async () => {
      getInstanceSettings.mockResolvedValue({ ...saved, rateMaxRequests: 5000 });
      const { container } = await ready();
      expect(limitInput(container, 'rateMaxRequests').value).toBe('5000');
    });

    it('warns when raising a limit and saves the number', async () => {
      updateInstanceSettings.mockResolvedValue({ ...saved, concurrencyMax: 250 });
      const { container, button, queryByRole } = await ready();
      const concurrency = limitInput(container, 'concurrencyMax');

      type(concurrency, '50');
      expect(queryByRole('alert')).toBeNull();
      type(concurrency, '250');
      expect(queryByRole('alert')!.textContent).toContain('You are raising M203');

      fireEvent.click(button);
      expect(updateInstanceSettings).toHaveBeenCalledWith({ concurrencyMax: 250 });
      await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
      expect(concurrency.value).toBe('250');
    });

    it('compares a raise with the saved limit, not the default', async () => {
      getInstanceSettings.mockResolvedValue({ ...saved, concurrencyMax: 300 });
      const { container, queryByRole } = await ready();
      type(limitInput(container, 'concurrencyMax'), '200');
      expect(queryByRole('alert')).toBeNull();
    });

    it('warns when clearing a lowered limit raises it back to the default', async () => {
      getInstanceSettings.mockResolvedValue({ ...saved, concurrencyMax: 3, rateMaxRequests: 5000 });
      const { container, queryByRole } = await ready();
      type(limitInput(container, 'rateMaxRequests'), '');
      expect(queryByRole('alert')).toBeNull();
      type(limitInput(container, 'concurrencyMax'), '');
      expect(queryByRole('alert')!.textContent).toContain('You are raising M203');
    });

    it('sends null when a saved limit is cleared', async () => {
      getInstanceSettings.mockResolvedValue({ ...saved, ipRateMaxRequests: 9000 });
      updateInstanceSettings.mockResolvedValue(saved);
      const { container, button } = await ready();
      type(limitInput(container, 'ipRateMaxRequests'), '');
      fireEvent.click(button);
      expect(updateInstanceSettings).toHaveBeenCalledWith({ ipRateMaxRequests: null });
    });

    it('blocks saving a value out of range or not whole', async () => {
      const { container, button } = await ready();
      const concurrency = limitInput(container, 'concurrencyMax');
      for (const bad of ['0', '10001', '2.5']) {
        type(concurrency, bad);
        expect(concurrency.getAttribute('aria-invalid')).toBe('true');
        expect(container.textContent).toContain('Use a whole number from 1 to 10,000.');
        expect(button.disabled).toBe(true);
      }
      type(concurrency, '20');
      expect(concurrency.getAttribute('aria-invalid')).toBe('false');
      expect(button.disabled).toBe(false);
    });
  });
});
