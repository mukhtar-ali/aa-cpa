import type { Meta, StoryObj } from '@storybook/react-vite';
import { NumberedList } from './NumberedList';

const meta: Meta<typeof NumberedList> = {
  title: 'Sections/NumberedList',
  component: NumberedList,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof NumberedList>;

export const LightEnglish: Story = {
  args: {
    locale: 'en',
    items: [
      { title: 'Clarity first.', body: 'Plain advice before every filing deadline.' },
      { title: 'Partner access.', body: 'Direct involvement from the signing partner.' },
      { title: 'Predictable scope.', body: 'Agreed milestones with no surprises.' },
    ],
  },
};

export const InverseArabic: Story = {
  args: {
    tone: 'inverse',
    locale: 'ar',
    items: [
      { title: 'وضوح من البداية.', body: 'نطاق عمل وجدول زمني متفق عليهما قبل البدء.' },
      { title: 'شريك يوقّع ويتابع.', body: 'تواصل مباشر مع الشريك المرخّص المسؤول عن ملفك.' },
      { title: 'التزام بالمواعيد.', body: 'تسليم التقارير قبل مواعيد الزكاة والضريبة بوقت كافٍ.' },
    ],
  },
  render: (args) => (
    <div dir="rtl" lang="ar" className="rounded-section bg-bg-inverse p-8 text-text-inverse">
      <NumberedList {...args} />
    </div>
  ),
};
