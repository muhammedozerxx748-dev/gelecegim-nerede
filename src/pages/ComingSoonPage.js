import { StubPanel } from '../components/StubPanel.js?v=680529afd517';
import { Button } from '../components/Button.js?v=680529afd517';

/** Plan dışı menü bağlantıları (Röportajlar, Yol Haritam) için ortak sayfa. */
export default {
  title: 'Yakında',
  render: ({ path }) =>
    StubPanel({
      eyebrow: 'Planlanmamış sayfa',
      title: 'Bu sayfa henüz planda yok',
      description: `"${path}" menüde yer alıyor, ancak rapordaki adımlarda ayrı bir sayfası tanımlı değil.`,
      extra: `<p style="margin-top:1.5rem">${Button({ label: 'Ana Ekrana Dön', variant: 'primary', href: '#/' })}</p>`,
    }),
};
