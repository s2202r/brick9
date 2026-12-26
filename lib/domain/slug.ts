/** "Sharma Plots & Homes" becomes "sharma-plots-homes". Empty when the name has no Latin letters. */
export const slugFrom = (name: string) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '')
