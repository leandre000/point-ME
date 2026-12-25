/** A random UUID that only has to differ between one person's own posts. It is not a secret, so Math.random is enough. */
export const newKey = (): string => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
