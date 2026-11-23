/** Web preview: a file input; returns the File (JPEG/PNG). */
export function pickPhoto(): Promise<File | null> {
  return new Promise((res) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png';
    i.onchange = () => res(i.files?.[0] ?? null); i.oncancel = () => res(null); i.click();
  });
}
