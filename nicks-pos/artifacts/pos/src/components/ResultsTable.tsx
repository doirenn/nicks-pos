import React from 'react';

type Column<T> = {
  header: string;
  accessor: keyof T | ((row: T) => React.ReactNode);
  width?: string;
  align?: 'left' | 'center' | 'right';
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string;
  onSelect?: (row: T) => void;
  selectedKey?: string;
  height?: string;
};

export function ResultsTable<T>({ columns, data, keyExtractor, onSelect, selectedKey, height = 'h-[300px]' }: Props<T>) {
  return (
    <div className={`overflow-x-auto ${height} border-t border-bff-border bg-white relative`}>
      <table className="w-full text-sm text-left">
        <thead className="bg-bff-surface-2 text-bff-muted font-semibold sticky top-0 shadow-sm z-0">
          <tr>
            {columns.map((col, i) => (
              <th 
                key={i} 
                className={`p-3 border-b border-bff-border ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''}`}
                style={col.width ? { width: col.width } : undefined}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-8 text-center text-bff-muted italic border-b border-bff-border">
                No data available.
              </td>
            </tr>
          ) : (
            data.map((row, i) => {
              const key = keyExtractor(row, i);
              const isSelected = selectedKey === key;
              return (
                <tr 
                  key={key}
                  onClick={() => onSelect && onSelect(row)}
                  className={`border-b border-bff-border transition-colors ${onSelect ? 'cursor-pointer hover:bg-bff-surface-2' : ''} ${isSelected ? 'bg-bff-accent/15' : ''}`}
                >
                  {columns.map((col, j) => {
                    const content = typeof col.accessor === 'function' 
                      ? col.accessor(row)
                      : String(row[col.accessor] ?? '');
                    return (
                      <td 
                        key={j} 
                        className={`p-3 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''}`}
                      >
                        {content}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
