import { Button, InputGroup, Spinner } from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import { Box } from '../Layout/Box/Box';
import { OutlineIcon } from '@/components/OutlineIcon';

interface DashboardSearchButtonProps {
  value: string;
  onChange: (value: string) => void;
  isLoading?: boolean;
}

/** Search box of the actions bar. */
export function DashboardSearchButton({
  value,
  onChange,
  isLoading = false,
}: DashboardSearchButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const hasValue = value.length > 0;

  const handleClear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  return (
    <InputGroup
      className="dashboard__search"
      inputRef={inputRef}
      type="text"
      role="searchbox"
      leftElement={<OutlineIcon icon="search" size={16} />}
      rightElement={
        hasValue ? (
          <Box display="flex" alignItems="center" h="32px" px={1}>
            {isLoading && <Spinner size={16} />}
            <Button
              minimal
              icon="cross"
              aria-label={intl.get('clear')}
              onClick={handleClear}
            />
          </Box>
        ) : undefined
      }
      placeholder={intl.get('table.search')}
      aria-label={intl.get('search')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
