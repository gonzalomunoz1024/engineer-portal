/** Uploads an image to the portal and answers with the URL to put in a page. */
export async function uploadImage(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch('/v1/assets', { method: 'POST', body: form })
  if (!res.ok) {
    let message = 'The image could not be uploaded'
    try {
      const j = await res.json()
      if (typeof j?.error === 'string') message = j.error
    } catch {
      /* not json */
    }
    throw new Error(message)
  }
  return ((await res.json()) as { url: string }).url
}

export const isImage = (f: File) => /^image\/(png|jpe?g|gif|webp)$/.test(f.type)

/** Opens the system file picker for one image. */
export function pickImage(): Promise<File | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/png,image/jpeg,image/gif,image/webp'
    input.onchange = () => resolve(input.files?.[0])
    input.click()
  })
}
