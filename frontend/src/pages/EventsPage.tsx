import { Alert, Box, Button, Container, Group, Loader, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { fetchSession, sessionQueryKey, signOut } from '../api/session.ts';
import { SignInForm } from '../components/SignInForm.tsx';
import { useSessionMutation } from '../useSessionMutation.ts';

function OwnerContent() {
  const { mutate, isPending, isError } = useSessionMutation(signOut, { signedIn: false });

  return (
    <>
      {isError && (
        <Alert color="red" mb="lg" title="Не удалось выйти">
          Сервер не ответил или вернул ошибку. Попробуйте ещё раз.
        </Alert>
      )}
      <Button variant="default" loading={isPending} onClick={() => mutate()}>
        Выйти
      </Button>
    </>
  );
}

function EventsContent() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: sessionQueryKey,
    queryFn: fetchSession,
    retry: false,
    networkMode: 'always',
  });

  if (isPending) {
    return (
      <Group role="status">
        <Loader size="sm" />
        <Text>Проверяем вход…</Text>
      </Group>
    );
  }

  if (!data) {
    return (
      <Alert color="red" title="Не удалось проверить вход">
        <Text size="sm" mb="md">
          Сервер не ответил или вернул ошибку. Попробуйте ещё раз.
        </Text>
        <Button variant="default" loading={isFetching} onClick={() => refetch()}>
          Повторить
        </Button>
      </Alert>
    );
  }

  return data.signedIn ? (
    <OwnerContent />
  ) : (
    <Box maw={420}>
      <SignInForm />
    </Box>
  );
}

export function EventsPage() {
  return (
    <Container size="lg" py="xl">
      <Title order={1} mb="xl">
        Предстоящие события
      </Title>
      <EventsContent />
    </Container>
  );
}
