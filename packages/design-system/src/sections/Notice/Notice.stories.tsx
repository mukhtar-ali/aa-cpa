import type { Meta, StoryObj } from '@storybook/react-vite';
import { Notice } from './Notice';

const meta: Meta<typeof Notice> = {
  title: 'Sections/Notice',
  component: Notice,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Notice>;

export const TranslationFallback: Story = {
  args: {
    lang: 'en',
    dir: 'ltr',
    children: 'This content is currently available in Arabic only',
  },
};

export const TitledCardArabic: Story = {
  args: {
    title: 'لديك سؤال حول الوظيفة؟',
    href: '#contact',
    children: 'تواصل معنا وسنجيبك قبل التقديم.',
  },
  render: (args) => (
    <div dir="rtl" lang="ar" className="max-w-sm">
      <Notice {...args} />
    </div>
  ),
};
