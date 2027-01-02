'use client';

import { Button, CounterLabel, Spinner } from '@primer/react';

import classes from './ButtonWithLoader.module.css';

export function ButtonWithLoader({ children, count, disabled, isLoading, leadingVisual, onClick, ...props }) {
  const counter = count !== undefined && <ButtonCounter variant={props.variant}>{count}</ButtonCounter>;

  // Um botão com `disabled` perde o foco, e ele não volta quando o carregamento termina. Por isso o
  // carregamento usa `aria-disabled` e cancela o clique, o que também impede um novo envio do formulário,
  // inclusive com Enter em um campo.
  const buttonProps = {
    ...props,
    disabled,
    onClick: isLoading ? preventDefault : onClick,
    ...(isLoading && { 'aria-disabled': true }),
  };

  // Havendo `leadingVisual`, o Spinner toma o lugar do ícone em vez de entrar ao lado dele: os dois
  // têm 16px, então o botão não muda de largura e não sobra o espaço reservado para o Spinner.
  if (leadingVisual) {
    return (
      <Button {...buttonProps} leadingVisual={isLoading ? LoadingVisual : leadingVisual}>
        {children}
        {counter}
      </Button>
    );
  }

  return (
    <Button {...buttonProps}>
      <SpinnerWrapper isLoading={isLoading}>
        {children}
        {counter}
      </SpinnerWrapper>
    </Button>
  );
}

function preventDefault(event) {
  event.preventDefault();
}

function SpinnerWrapper({ children, isLoading }) {
  return (
    <span className={classes.Wrapper} data-loading={isLoading || undefined}>
      {/* Escondido com `scale(0)`, o Spinner ainda entraria no nome acessível do botão ("Loading"). */}
      <span className={classes.Spinner} aria-hidden={!isLoading}>
        <Spinner size="small" />
      </span>
      <span className={classes.Content}>{children}</span>
    </span>
  );
}

function LoadingVisual() {
  return <Spinner size="small" />;
}

function ButtonCounter({ children, variant }) {
  return (
    <CounterLabel className={classes.Counter} data-variant={variant || 'default'}>
      {children}
    </CounterLabel>
  );
}
