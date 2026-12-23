import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from './button';
import { PlusIcon } from './icons';

const meta: Meta<typeof Button> = { component: Button, args: { children: 'Button' } };
export default meta;

type Story = StoryObj<typeof Button>;

export const Plain: Story = {};
export const Primary: Story = { args: { variant: 'primary' } };
export const Quiet: Story = { args: { variant: 'quiet' } };
export const WithIcon: Story = { args: { children: <><PlusIcon /> New</> } };
export const IconOnly: Story = { args: { shape: 'icon', 'aria-label': 'New', children: <PlusIcon /> } };
export const Disabled: Story = { args: { disabled: true } };
