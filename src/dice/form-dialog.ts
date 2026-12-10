/**
 * Thin wrapper over `DialogV2.wait` for the system's "fill in a few fields,
 * press a button" prompts.
 *
 * DialogV2 renders `content` inside its own `<form>`, so callers pass plain
 * markup (a `<div class="hbm-dialog">`, never a nested `<form>`). The confirm
 * button's callback reads the surrounding form with `FormDataExtended` and
 * hands the parsed object to `collect`.
 */

export interface FormDialogOptions<T> {
  title: string;
  /** Markup for the body - do NOT include a `<form>` element. */
  content: string;
  /** Confirm-button label. */
  label: string;
  /** Confirm-button icon class string, e.g. `fas fa-dice-d6`. */
  icon: string;
  /** Turn the submitted form data into the dialog's result. */
  collect: (data: Record<string, unknown>) => T;
  /** Add an explicit Cancel button (closing the window always cancels). */
  cancelButton?: boolean;
  /** Called after each render with the dialog's root element. */
  onRender?: (root: HTMLElement) => void;
}

/** Resolves with `collect`'s result, or `null` if the dialog was cancelled/closed. */
export async function formDialog<T>(opts: FormDialogOptions<T>): Promise<T | null> {
  const { DialogV2 } = foundry.applications.api as unknown as { DialogV2: any };

  const buttons: Array<Record<string, unknown>> = [
    {
      action: 'confirm',
      label: opts.label,
      icon: opts.icon,
      default: true,
      // Wrapped so a falsy result (e.g. 0) is not mistaken for "cancelled".
      callback: (_event: Event, button: HTMLButtonElement) => ({
        value: opts.collect(new foundry.applications.ux.FormDataExtended(button.form as HTMLFormElement).object),
      }),
    },
  ];
  if (opts.cancelButton) {
    buttons.push({
      action: 'cancel',
      label: game.i18n.localize('HBM.ui.cancel'),
      icon: 'fas fa-times',
      callback: () => null,
    });
  }

  const result = await DialogV2.wait({
    window: { title: opts.title },
    content: opts.content,
    buttons,
    rejectClose: false,
    modal: false,
    render: opts.onRender ? (_event: Event, dialog: { element: HTMLElement }) => opts.onRender!(dialog.element) : undefined,
  });

  return result && typeof result === 'object' && 'value' in result ? (result as { value: T }).value : null;
}
