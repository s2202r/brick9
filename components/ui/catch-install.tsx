/** The browser offers the installation once, on a slow phone before the page's own scripts have arrived. This keeps the offer for components/ui/install.tsx. */
export const CatchInstall = () => <script dangerouslySetInnerHTML={{ __html: "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.installOffer=e})" }} />
