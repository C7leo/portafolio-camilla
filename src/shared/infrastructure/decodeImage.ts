export async function decodeImage(path: string) {
  const image = new Image()
  let timer: ReturnType<typeof setTimeout> | undefined
  image.src = path
  try {
    await Promise.race([
      image.decode(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Image decode timed out')), 10_000)
      }),
    ])
    return image
  } catch (error) {
    image.removeAttribute('src')
    throw error
  } finally {
    clearTimeout(timer)
  }
}
