import { Logo } from './Logo.js?v=46a065a8b77b';

export function Footer() {
  const year = new Date().getFullYear();
  return `
    <footer class="footer">
      <div class="container footer__inner">
        ${Logo({ variant: 'dark', iconSize: 40 })}
        <nav class="footer__links" aria-label="Alt menü">
          <a href="#/">Keşfet</a>
          <a href="#/alan">Meslekler</a>
          <a href="#/roportajlar">Röportajlar</a>
          <a href="#/test">Kariyer Testi</a>
          <a href="#/geri-bildirim">Geri Bildirim</a>
        </nav>
        <p class="footer__copy">© ${year} Geleceğim Nerede? • Herkes için ücretsiz kariyer keşfi ve röportaj platformu.</p>
      </div>
    </footer>`;
}
