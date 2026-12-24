export async function saveImage(url: string): Promise<string> {
  const picture = await (await fetch(url)).blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(picture);
  link.download = `content-${Date.now()}.jpg`;
  link.click();
  URL.revokeObjectURL(link.href);
  return 'Downloaded';
}

export const confirm = async (title: string, message: string, _action: string) => window.confirm(`${title}\n${message}`);
