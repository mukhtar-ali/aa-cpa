import type { Meta, StoryObj } from '@storybook/react-vite';
import { ServiceStack } from './ServiceStack';

const meta: Meta<typeof ServiceStack> = {
  title: 'Sections/ServiceStack',
  component: ServiceStack,
  tags: ['autodocs'],
  parameters: { design: { type: 'figma', url: 'https://www.figma.com/design/1jzfujyx2OJ6EKDRD2X6Xm/AA-CPA?node-id=448-41771' } },
};
export default meta;
type Story = StoryObj<typeof ServiceStack>;

const ph = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='429' height='336'%3E%3Crect width='429' height='336' fill='%23566157'/%3E%3C/svg%3E";
const image = { src: ph, alt: '', width: 429, height: 336, decorative: true };
const card = (id: string, title: string) => ({ id, title, summary: title, image, href: '#', ctaLabel: 'تعرف على الخدمة' });

export const Arabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar" className="bg-bg-page p-8">
      <ServiceStack counterLabel="الخدمة" services={[card('a', 'المراجعة الخارجية'), card('b', 'الخدمات الضريبية')]} />
    </div>
  ),
};

export const English: Story = {
  render: () => (
    <div className="bg-bg-page p-8">
      <ServiceStack counterLabel="Service" services={[card('a', 'External audit'), card('b', 'Tax services')]} />
    </div>
  ),
};
