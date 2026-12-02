import type { Meta, StoryObj } from '@storybook/react-vite';
import { TeamSection } from './TeamSection';

const meta: Meta<typeof TeamSection> = {
  title: 'Sections/TeamSection',
  component: TeamSection,
  tags: ['autodocs'],
  parameters: { design: { type: 'figma', url: 'https://www.figma.com/design/1jzfujyx2OJ6EKDRD2X6Xm/AA-CPA?node-id=519-39283' } },
};
export default meta;
type Story = StoryObj<typeof TeamSection>;

const photo = { src: 'https://placehold.co/560x442', alt: '', width: 560, height: 442, decorative: true };

export const Arabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <TeamSection
        eyebrow="حياتنا في الشركة"
        title="فريق كبير،"
        accent="أثر كبير"
        body="نعمل مع منشآت من قطاعات مختلفة، ويشارك كل عضو في الفريق في ملفات حقيقية منذ يومه الأول."
        image={photo}
        quote={{ text: '«تعلّمت هنا في سنة ما لم أتعلمه في ثلاث.»', name: 'سارة القحطاني', role: 'مراجعة حسابات · منذ 2023' }}
        stats={[
          { value: '+120', label: 'عميلًا نخدمهم' },
          { value: '8', label: 'قطاعات' },
          { value: '92%', label: 'نسبة البقاء' },
        ]}
        photos={[photo, photo, photo, photo]}
      />
    </div>
  ),
};
