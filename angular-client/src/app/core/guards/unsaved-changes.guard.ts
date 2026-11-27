import { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  confirmDiscardChanges?(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  if (!component || !component.hasUnsavedChanges()) {
    return true;
  }
  if (typeof component.confirmDiscardChanges === 'function') {
    return component.confirmDiscardChanges();
  }
  if (typeof globalThis.confirm === 'function') {
    return globalThis.confirm('У формі є незбережені зміни. Залишити сторінку без збереження?');
  }
  return true;
};
