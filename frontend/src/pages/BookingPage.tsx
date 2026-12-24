import type { Slot, SlotList } from '@app/shared';
import { Alert, Button, Container, Grid, Group, Loader, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchSlots } from '../api/slots.ts';
import { BookingInformation } from '../components/BookingInformation.tsx';
import { SlotCalendar } from '../components/SlotCalendar.tsx';
import { SlotStatusList } from '../components/SlotStatusList.tsx';
import { getDay } from '../dates.ts';

function groupByDay({ slots, ownerTimeZone }: SlotList): Map<string, Slot[]> {
  const days = new Map<string, Slot[]>();
  for (const slot of slots) {
    const day = getDay(slot.startsAt, ownerTimeZone);
    const daySlots = days.get(day);
    if (daySlots) daySlots.push(slot);
    else days.set(day, [slot]);
  }
  return days;
}

function SlotPicker({ slotList }: { slotList: SlotList }) {
  const [day, setDay] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);

  // The list is refetched in the background, so the selection may no longer be available.
  const days = groupByDay(slotList);
  const selectedDay = day !== null && days.has(day) ? day : null;
  const daySlots = selectedDay === null ? undefined : days.get(selectedDay);
  const selectedSlot = daySlots?.find(
    (slot) => slot.startsAt === startsAt && slot.status === 'free',
  );

  const slotFormat = {
    durationMinutes: slotList.slotDurationMinutes,
    timeZone: slotList.ownerTimeZone,
  };

  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, md: 3 }}>
        <BookingInformation
          day={selectedDay}
          slots={daySlots}
          selected={selectedSlot}
          {...slotFormat}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 5 }}>
        <SlotCalendar
          days={days}
          value={selectedDay}
          onChange={(newDay) => {
            setDay(newDay);
            setStartsAt(null);
          }}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 4 }}>
        <SlotStatusList
          slots={daySlots}
          selected={selectedSlot}
          onSelect={(slot) => setStartsAt(slot.startsAt)}
          {...slotFormat}
        />
      </Grid.Col>
    </Grid>
  );
}

function BookingContent() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: ['slots'],
    queryFn: fetchSlots,
    retry: false,
  });

  if (isPending) {
    return (
      <Group role="status">
        <Loader size="sm" />
        <Text>Загружаем слоты…</Text>
      </Group>
    );
  }

  if (!data) {
    return (
      <Alert color="red" title="Не удалось загрузить слоты">
        <Text size="sm" mb="md">
          Сервер не ответил или вернул ошибку. Попробуйте ещё раз.
        </Text>
        <Button variant="default" loading={isFetching} onClick={() => refetch()}>
          Повторить
        </Button>
      </Alert>
    );
  }

  return <SlotPicker slotList={data} />;
}

export function BookingPage() {
  return (
    <Container size="lg" py="xl">
      <Title order={1} mb="xl">
        Запись на звонок
      </Title>
      <BookingContent />
    </Container>
  );
}
