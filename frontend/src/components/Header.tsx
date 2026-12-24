import { Button, Container, Group, Text } from '@mantine/core';
import { Link, useMatch } from 'react-router';
import classes from './Header.module.css';

function LogoIcon() {
  return (
    <svg
      aria-hidden="true"
      className={classes.logoIcon}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18M12 14v3l2 1" />
    </svg>
  );
}

export function Header() {
  const isBooking = useMatch('/book') !== null;

  return (
    <header className={classes.header}>
      <Container size="lg" h="100%">
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Link to="/" className={classes.logo}>
            <LogoIcon />
            <Text component="span" fw={700}>
              Календарь звонков
            </Text>
          </Link>
          <nav>
            <Button
              component={Link}
              to="/book"
              variant={isBooking ? 'light' : 'subtle'}
              color="gray"
              aria-current={isBooking ? 'page' : undefined}
            >
              Записаться
            </Button>
          </nav>
        </Group>
      </Container>
    </header>
  );
}
