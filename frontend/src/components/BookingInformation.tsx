import type { Slot } from '@app/shared';
import { Paper, Stack, Text } from '@mantine/core';
import { formatTimeRange, formatWeekdayAndDay } from '../dates.ts';
import { countFree } from '../slots.ts';
import { Panel } from './Panel.tsx';

interface BookingInformationProps {
  day: string | null;
  slots: Slot[] | undefined;
  selected: Slot | undefined;
  durationMinutes: number;
  timeZone: string;
}

export function BookingInformation({
  day,
  slots,
  selected,
  durationMinutes,
  timeZone,
}: BookingInformationProps) {
  const items = [
    { label: 'Выбранная дата', value: day ? formatWeekdayAndDay(day) : 'Дата не выбрана' },
    {
      label: 'Выбранное время',
      value: selected
        ? formatTimeRange(selected.startsAt, durationMinutes, timeZone)
        : 'Время не выбрано',
    },
    { label: 'Свободно', value: slots ? countFree(slots) : '—' },
    { label: 'Длительность', value: `${durationMinutes} мин` },
  ];

  return (
    <Panel title="Информация">
      <Stack gap="sm">
        {items.map(({ label, value }) => (
          <Paper key={label} bg="gray.1" p="sm">
            <Text size="sm" c="dimmed">
              {label}
            </Text>
            <Text size="sm">{value}</Text>
          </Paper>
        ))}
      </Stack>
    </Panel>
  );
}
