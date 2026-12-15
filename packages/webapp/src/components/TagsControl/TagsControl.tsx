import { Tag } from '@blueprintjs/core';
import clsx from 'classnames';
import type React from 'react';
import { Box } from '../Layout';
import styles from './TagsControl.module.scss';
import { useUncontrolled } from '@/hooks/useUncontrolled';

interface TagsControProps {
  options: Array<{
    label: React.ReactNode;
    value: string;
    /** Optional CSS color that highlights the tag, e.g. `var(--color-green-400)`. */
    color?: string;
  }>;
  initialValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}

export function TagsControl({
  options,
  initialValue,
  value,
  onValueChange,
}: TagsControProps) {
  const [_value, handleChange] = useUncontrolled<string>({
    initialValue,
    value,
    onChange: onValueChange,
    finalValue: '',
  });

  return (
    <Box className={styles.root}>
      {options.map((option, index) => (
        <Tag
          key={index}
          round
          interactive
          onClick={() => handleChange(option.value)}
          minimal={option.value !== _value}
          className={clsx(styles.tag, { [styles.colored]: !!option.color })}
          style={
            option.color
              ? ({ '--tag-color': option.color } as React.CSSProperties)
              : undefined
          }
        >
          {option.label}
        </Tag>
      ))}
    </Box>
  );
}
