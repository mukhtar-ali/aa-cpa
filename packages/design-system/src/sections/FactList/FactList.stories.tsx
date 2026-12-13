import type { Meta, StoryObj } from '@storybook/react-vite';
import { FactList } from './FactList';

const meta: Meta<typeof FactList> = {
  title: 'Sections/FactList',
  component: FactList,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof FactList>;

export const Arabic: Story = {
  args: {
    items: [
      { label: 'القسم', value: 'المراجعة' },
      { label: 'الموقع', value: 'الرياض' },
      { label: 'نوع الدوام', value: 'دوام كامل' },
      { label: 'الخبرة', value: '3–5 سنوات' },
    ],
  },
  render: (args) => (
    <div dir="rtl" lang="ar" className="max-w-xl">
      <FactList {...args} />
    </div>
  ),
};

export const English: Story = {
  args: {
    items: [
      { label: 'Department', value: 'Audit' },
      { label: 'Location', value: 'Riyadh' },
      { label: 'Working pattern', value: 'Full-time' },
      { label: 'Experience', value: '3–5 years' },
    ],
  },
  render: (args) => (
    <div dir="ltr" lang="en" className="max-w-xl">
      <FactList {...args} />
    </div>
  ),
};
