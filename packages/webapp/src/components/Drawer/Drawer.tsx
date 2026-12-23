import {
  Position,
  Drawer as BlueprintDrawer,
  DrawerProps as BlueprintDrawerProps,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React from 'react';
import '@/style/components/Drawer.scss';
import { DrawerProvider } from './DrawerProvider';
import { useSwipeToDismiss } from './useSwipeToDismiss';
import {
  withDrawerActions,
  WithDrawerActionsProps,
} from '@/containers/Drawer/withDrawerActions';
import { drawerRaiseKeySelector } from '@/store/dashboard/dashboard.selectors';
import { useAppSelector } from '@/store/hooks';

export interface DrawerProps extends Omit<BlueprintDrawerProps, 'isOpen'> {
  name: string;
  payload?: Record<string, unknown>;
  isOpen?: boolean;
}

type DrawerInnerProps = DrawerProps & WithDrawerActionsProps;

/**
 * Invisible anchor that enables swipe-to-dismiss on the drawer it renders in.
 */
function DrawerSwipeToDismiss({
  onDismiss,
  enabled,
}: {
  onDismiss: () => void;
  enabled: boolean;
}) {
  const ref = useSwipeToDismiss<HTMLSpanElement>(onDismiss, enabled);
  return <span ref={ref} hidden />;
}

/**
 * Drawer component.
 */
function DrawerComponent(props: DrawerInnerProps) {
  const {
    name,
    payload,
    isOpen,
    children,
    onClose,
    closeDrawer,
    position = Position.RIGHT,
    ...restProps
  } = props;

  // Drawers stack in mount order, so mounting again brings this one to the top.
  const raiseKey = useAppSelector((state) =>
    drawerRaiseKeySelector(state, name),
  );

  const handleClose = (event: React.SyntheticEvent<HTMLElement>) => {
    closeDrawer(name);
    onClose && onClose(event);
  };

  return (
    <BlueprintDrawer
      key={raiseKey}
      isOpen={isOpen as boolean}
      size={'700px'}
      canOutsideClickClose={true}
      canEscapeKeyClose={true}
      position={position}
      onClose={handleClose}
      portalClassName={'drawer-portal'}
      {...restProps}
    >
      <DrawerSwipeToDismiss
        enabled={position === Position.RIGHT}
        onDismiss={() => {
          closeDrawer(name);
          onClose &&
            onClose(undefined as unknown as React.SyntheticEvent<HTMLElement>);
        }}
      />
      <DrawerProvider name={name} payload={payload}>
        {children}
      </DrawerProvider>
    </BlueprintDrawer>
  );
}

const DrawerRoot = FF.pipe(DrawerComponent, withDrawerActions);
export { DrawerRoot as Drawer };
