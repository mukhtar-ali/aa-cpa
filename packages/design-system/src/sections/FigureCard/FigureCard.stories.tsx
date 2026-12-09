import type { Meta, StoryObj } from '@storybook/react-vite';
import { FigureCard } from './FigureCard';

const meta: Meta<typeof FigureCard> = {
  title: 'Sections/FigureCard',
  component: FigureCard,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof FigureCard>;

const photo = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480'%3E%3Crect width='640' height='480' fill='%23566157'/%3E%3C/svg%3E";

export const Arabic: Story = {
  args: {
    image: { src: photo, alt: 'الشريك المدير', width: 640, height: 480 },
    caption: 'عبدالرحمن الشبيبشيري\nشريك مراجعة مرخّص من الهيئة السعودية للمراجعين والمحاسبين',
  },
  render: (args) => (
    <div dir="rtl" lang="ar" className="max-w-md">
      <FigureCard {...args} />
    </div>
  ),
};

export const English: Story = {
  args: {
    image: { src: photo, alt: 'Managing partner', width: 640, height: 480 },
    caption: 'Abdulrahman Al-Shabibshiri\nSOCPA-licensed audit partner',
  },
  render: (args) => (
    <div dir="ltr" lang="en" className="max-w-md">
      <FigureCard {...args} />
    </div>
  ),
};
