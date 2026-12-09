import type { Meta, StoryObj } from '@storybook/react-vite';
import { SurfaceCard } from './SurfaceCard';

const meta: Meta<typeof SurfaceCard> = {
  title: 'Layout/SurfaceCard',
  component: SurfaceCard,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof SurfaceCard>;

export const Default: Story = {
  render: () => (
    <div className="bg-bg-page p-6">
      <SurfaceCard>
        <p className="text-body-md text-text-body">Long-form content sits inside this elevated surface card.</p>
      </SurfaceCard>
    </div>
  ),
};
