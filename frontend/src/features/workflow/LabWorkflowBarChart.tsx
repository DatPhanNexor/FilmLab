import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface LabWorkflowChartPoint {
  stage: string;
  count: number;
}

export interface LabWorkflowBarChartProps {
  data: LabWorkflowChartPoint[];
  palette: {
    grid: string;
    axisText: string;
    primary: string;
  };
  ariaLabel: string;
}

/**
 * Lazy-isolated Recharts wrapper so non-portal routes never fetch the charts bundle.
 */
export function LabWorkflowBarChart({ data, palette, ariaLabel }: LabWorkflowBarChartProps) {
  return (
    <div style={{ width: '100%', height: 240 }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} />
          <XAxis dataKey="stage" tick={{ fill: palette.axisText, fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fill: palette.axisText, fontSize: 11 }} />
          <Tooltip />
          <Bar dataKey="count" fill={palette.primary} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default LabWorkflowBarChart;
