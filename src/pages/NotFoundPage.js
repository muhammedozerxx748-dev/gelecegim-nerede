import { StubPanel } from '../components/StubPanel.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';

export default {
  title: 'Sayfa bulunamadı',
  render: ({ path }) =>
    StubPanel({
      eyebrow: '404',
      title: 'Sayfa bulunamadı',
      description: `"${path}" adresinde bir sayfa yok.`,
      extra: `<p style="margin-top:1.5rem">${Button({ label: 'Ana Ekrana Dön', variant: 'primary', href: '#/' })}</p>`,
    }),
};
