import { Alert, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.ts';

function HealthStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: 10_000,
  });

  if (isPending) {
    return (
      <Group role="status">
        <Loader size="sm" />
        <Text>Проверяем состояние сервиса…</Text>
      </Group>
    );
  }

  if (isError) {
    return (
      <Alert color="red" title="Сервер не отвечает">
        Не удалось получить ответ от API.
      </Alert>
    );
  }

  if (data.database === 'down') {
    return (
      <Alert color="yellow" title="База данных недоступна">
        API работает, но не может подключиться к базе данных.
      </Alert>
    );
  }

  return (
    <Alert color="green" title="Всё работает">
      API и база данных доступны.
    </Alert>
  );
}

export function HomePage() {
  return (
    <Stack>
      <Title order={1}>Календарь звонков</Title>
      <HealthStatus />
    </Stack>
  );
}
