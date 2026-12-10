import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formDialog } from '../../src/dice/form-dialog';

const g = globalThis as any;

describe('formDialog', () => {
  let wait: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    wait = vi.fn();
    g.foundry.applications.api.DialogV2 = { wait };
    g.foundry.applications.ux = {
      FormDataExtended: class {
        object: Record<string, unknown>;
        constructor(form: any) { this.object = form.data; }
      },
    };
    g.game = { i18n: { localize: (k: string) => k } };
  });

  const opts = { title: 't', content: '<div></div>', label: 'Go', icon: 'fas fa-x', collect: (fd: any) => Number(fd.n) };

  it('passes collected form data through the confirm callback', async () => {
    wait.mockImplementation(async (o: any) => o.buttons[0].callback({}, { form: { data: { n: '0' } } }));
    expect(await formDialog(opts)).toBe(0); // falsy result is preserved, not treated as cancel
    expect(wait.mock.calls[0][0].window.title).toBe('t');
    expect(wait.mock.calls[0][0].rejectClose).toBe(false);
  });

  it('returns null when the dialog is closed', async () => {
    wait.mockResolvedValue(null);
    expect(await formDialog(opts)).toBeNull();
  });

  it('adds a cancel button only on request and returns null for it', async () => {
    wait.mockImplementation(async (o: any) => o.buttons[1].callback());
    expect(await formDialog({ ...opts, cancelButton: true })).toBeNull();
    expect(wait.mock.calls[0][0].buttons).toHaveLength(2);
    wait.mockResolvedValue(null);
    await formDialog(opts);
    expect(wait.mock.calls[1][0].buttons).toHaveLength(1);
  });

  it('wires onRender to the dialog element', async () => {
    const onRender = vi.fn();
    wait.mockImplementation(async (o: any) => { o.render({}, { element: 'EL' }); return null; });
    await formDialog({ ...opts, onRender });
    expect(onRender).toHaveBeenCalledWith('EL');
  });
});
