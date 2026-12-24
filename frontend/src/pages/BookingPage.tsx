import { Alert, Button, Container, Group, Loader, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { fetchSlots, slotsQueryKey } from '../api/slots.ts';
import { BookingSteps } from '../components/BookingSteps.tsx';

function BookingContent() {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: slotsQueryKey,
    queryFn: fetchSlots,
    retry: false,
    networkMode: 'always',
  });

  if (isPending) {
    return (
      <Group role="status">
        <Loader size="sm" />
        <Text>Загружаем слоты…</Text>
      </Group>
    );
  }

  return (
    <>
      {isError && (
        <Alert
          color="red"
          mb="lg"
          title={data ? 'Не удалось обновить слоты' : 'Не удалось загрузить слоты'}
        >
          <Text size="sm" mb="md">
            {data
              ? 'Часть слотов могли уже занять.'
              : 'Сервер не ответил или вернул ошибку. Попробуйте ещё раз.'}
          </Text>
          <Button variant="default" loading={isFetching} onClick={() => refetch()}>
            Повторить
          </Button>
        </Alert>
      )}
      {data && <BookingSteps slotList={data} />}
    </>
  );
}

export function BookingPage() {
  return (
    <Container size="lg" py="xl">
      <Title order={1}>Запись на звонок</Title>
      <Text c="dimmed" mb="xl">
        Время московское
      </Text>
      <BookingContent />
    </Container>
  );
}
