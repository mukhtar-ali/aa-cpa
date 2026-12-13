import type { Meta, StoryObj } from '@storybook/react-vite';
import { SignatorySection } from './SignatorySection';

const meta: Meta<typeof SignatorySection> = {
  title: 'Sections/SignatorySection',
  component: SignatorySection,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', design: { type: 'figma', url: 'https://www.figma.com/design/1jzfujyx2OJ6EKDRD2X6Xm/AA-CPA?node-id=448-40896' } },
};
export default meta;
type Story = StoryObj<typeof SignatorySection>;

const ph = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='647' height='769'%3E%3Crect width='647' height='769' fill='%23566157'/%3E%3C/svg%3E";
const image = { src: ph, alt: '', width: 647, height: 769, decorative: true };

export const Arabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <SignatorySection
        eyebrow="من يوقّع ملفك"
        title="شركة مرخّصة من الهيئة السعودية للمراجعين والمحاسبين القانونيين."
        accent="120+ عميل في 8 قطاعات"
        paragraphs={['بدأنا من ملاحظة بسيطة.', 'يشرف على كل ملف شريك مرخّص.']}
        action={{ label: 'أطلب عرض سعر', href: '#' }}
        image={image}
        caption={'ترخيص رقم 522\nعضو مستقل في شبكة 3E Accounting العالمية'}
      />
    </div>
  ),
};

export const English: Story = {
  render: () => (
    <SignatorySection eyebrow="Who signs your file" title="A SOCPA-licensed firm." accent="120+ clients in 8 sectors" paragraphs={['A licensed partner oversees every file.']} image={image} caption={'Licence No. 522\nIndependent member of 3E Accounting International'} />
  ),
};
