"use client"

import * as React from "react"
import * as RechartsPrimitive from "recharts"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Table2 } from "lucide-react"

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: "", dark: ".dark" } as const

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
}

type ChartContextProps = {
  config: ChartConfig
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}


// --- Text alternative (WCAG 1.1.1) ---
// Every chart can be read as a table: the rows come from the chart's own `data` and its series, so the figures a
// chart draws and the figures in its table can't drift apart. Charts need no extra props.

export type ChartTable = {
  /** What the chart shows, for the chart's accessible name and the table's caption. */
  summary: string
  columns: { key: string; header: string }[]
  /** Formats the category column when its values are raw numbers such as timestamps. */
  categoryFormat?: (v: number) => string
  rows: Record<string, unknown>[]
  /** How many rows the data has; `rows` stops at CHART_TABLE_MAX_ROWS. */
  total: number
  /** The unit the chart's value axis shows (such as "%"), added to each number; only when every value axis agrees. */
  unit?: string
}

const CHART_TABLE_MAX_ROWS = 400

function humanizeKey(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key
}

function isSeriesType(type: unknown): boolean {
  return type === RechartsPrimitive.Line || type === RechartsPrimitive.Bar || type === RechartsPrimitive.Area
}

type ChartKeys = { x?: string; xName?: string; xFormat?: (v: number) => string; y?: string; yName?: string; series: string[]; valueAxisUnits: string[] }

/** The category axis and series keys declared under a chart element (fragments and arrays are looked through). */
function collectChartKeys(nodes: React.ReactNode, found: ChartKeys) {
  React.Children.forEach(nodes, (node) => {
    if (!React.isValidElement(node)) return
    const props = node.props as { dataKey?: unknown; name?: unknown; type?: unknown; tickFormatter?: unknown; unit?: unknown; hide?: unknown; children?: React.ReactNode }
    const isAxis = node.type === RechartsPrimitive.XAxis || node.type === RechartsPrimitive.YAxis
    if (node.type === React.Fragment) {
      collectChartKeys(props.children, found)
    } else if (isAxis && typeof props.dataKey !== "string") {
      // An axis with no dataKey carries the values; its unit (if any) is what the numbers are in.
      if (!props.hide) found.valueAxisUnits.push(typeof props.unit === "string" ? props.unit : "")
    } else if (node.type === RechartsPrimitive.XAxis && typeof props.dataKey === "string") {
      found.x ??= props.dataKey
      if (typeof props.name === "string") found.xName ??= props.name
      // A numeric axis (times as epoch milliseconds, say) is read through the same formatter its ticks use.
      if (props.type === "number" && typeof props.tickFormatter === "function") found.xFormat ??= props.tickFormatter as (v: number) => string
    } else if (node.type === RechartsPrimitive.YAxis && typeof props.dataKey === "string") {
      found.y ??= props.dataKey
      if (typeof props.name === "string") found.yName ??= props.name
    } else if (isSeriesType(node.type) && typeof props.dataKey === "string" && !props.hide) {
      if (!found.series.includes(props.dataKey)) found.series.push(props.dataKey)
    }
  })
}

/** The chart element handed to ChartContainer (the one Recharts chart inside the ResponsiveContainer). */
function chartElementOf(children: React.ReactNode): React.ReactElement<{ data?: unknown; children?: React.ReactNode; accessibilityLayer?: boolean }> | null {
  const first = React.Children.toArray(children).find(React.isValidElement)
  return (first as React.ReactElement<{ data?: unknown; children?: React.ReactNode }> | undefined) ?? null
}

/**
 * The table behind a chart: a category column (the axis that names each point) and one column per series that has
 * at least one value. Null when the chart's data or series can't be read (nothing is then offered).
 */
export function chartTableFrom(children: React.ReactNode, config: ChartConfig): ChartTable | null {
  const chart = chartElementOf(children)
  const data = chart?.props.data
  if (!chart || !Array.isArray(data) || data.length === 0) return null
  const found: ChartKeys = { series: [], valueAxisUnits: [] }
  collectChartKeys(chart.props.children, found)

  const rowsAll = data.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
  const labelOf = (key: string, name?: string) => {
    const configured = config[key]?.label
    return typeof configured === "string" && configured ? configured : name || humanizeKey(key)
  }
  const categoryKey = found.x ?? found.y
  const seriesKeys = found.series.filter(key => rowsAll.some(row => row[key] !== undefined && row[key] !== null))
  if (rowsAll.length === 0 || seriesKeys.length === 0) return null

  const columns: ChartTable["columns"] = []
  if (categoryKey) columns.push({ key: categoryKey, header: labelOf(categoryKey, found.x ? found.xName : found.yName) })
  else columns.push({ key: "", header: "Point" })
  for (const key of seriesKeys) {
    if (key !== categoryKey) columns.push({ key, header: labelOf(key) })
  }
  const seriesHeaders = columns.slice(1).map(c => c.header)
  const units = found.valueAxisUnits
  const unit = units.length > 0 && units[0] && units.every(u => u === units[0]) ? units[0] : undefined
  return {
    unit,
    categoryFormat: found.x ? found.xFormat : undefined,
    summary: `${seriesHeaders.join(", ")} by ${columns[0].header.toLowerCase()}, ${rowsAll.length} ${rowsAll.length === 1 ? "point" : "points"}`,
    columns,
    rows: rowsAll.slice(0, CHART_TABLE_MAX_ROWS),
    total: rowsAll.length,
  }
}

function tableCell(value: unknown, unit = "", format?: (v: number) => string): string {
  if (format && typeof value === "number" && Number.isFinite(value)) return format(value)
  if (typeof value === "number") return Number.isFinite(value) ? `${Math.round(value * 100) / 100}${unit}` : "\u2014"
  if (typeof value === "string") return value || "\u2014"
  if (typeof value === "boolean") return value ? "Yes" : "No"
  return "\u2014"
}

const ChartDataTable = ({ table, id }: { table: ChartTable; id: string }) => (
  <div
    id={id}
    role="region"
    aria-label={`Data table: ${table.summary}`}
    // A scrolling area is reachable from the keyboard.
    tabIndex={0}
    className="min-h-0 flex-1 overflow-auto rounded-md border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <table className="w-full border-collapse text-xs">
      <thead className="sticky top-0 bg-muted">
        <tr>
          {table.columns.map(col => (
            <th key={col.key || "point"} scope="col" className="px-2 py-1.5 text-left font-medium">{col.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, i) => (
          <tr key={i} className="border-t">
            {table.columns.map((col, c) => {
              const text = col.key ? tableCell(row[col.key], c === 0 ? "" : table.unit, c === 0 ? table.categoryFormat : undefined) : String(i + 1)
              return c === 0
                ? <th key={c} scope="row" className="px-2 py-1 text-left font-normal">{text}</th>
                : <td key={c} className="px-2 py-1 tabular-nums">{text}</td>
            })}
          </tr>
        ))}
      </tbody>
    </table>
    {table.total > table.rows.length && (
      <p className="px-2 py-1.5 text-muted-foreground">Showing the first {table.rows.length} of {table.total} rows.</p>
    )}
  </div>
)

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    config: ChartConfig
    children: React.ComponentProps<
      typeof RechartsPrimitive.ResponsiveContainer
    >["children"]
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId()
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`
  const innerRef = React.useRef<HTMLDivElement | null>(null)
  const [showTable, setShowTable] = React.useState(false)
  const table = chartTableFrom(children, config)
  const tableId = `${chartId}-table`
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      innerRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  // WCAG 1.4.13: a tooltip that appears on hover/focus can be dismissed with
  // Escape. It returns on the next pointer movement over the chart.
  React.useEffect(() => {
    const node = innerRef.current
    if (!node) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") node.setAttribute("data-tooltip-dismissed", "")
    }
    const onMove = () => node.removeAttribute("data-tooltip-dismissed")
    document.addEventListener("keydown", onKey)
    node.addEventListener("pointermove", onMove)
    return () => {
      document.removeEventListener("keydown", onKey)
      node.removeEventListener("pointermove", onMove)
    }
  }, [])

  // A chart that opted into Recharts' own keyboard layer keeps it; the others are one image with a name, and the
  // table is how their figures are read.
  const ownKeyboardLayer = chartElementOf(children)?.props.accessibilityLayer === true
  const plotProps = table && !ownKeyboardLayer ? { role: "img", "aria-label": `Chart of ${table.summary}` } : {}

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        ref={setRefs}
        className={cn(
          "flex aspect-video flex-col text-xs [&[data-tooltip-dismissed]_.recharts-tooltip-wrapper]:!invisible [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-none [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none",
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        {table && (
          <div className="flex shrink-0 justify-end pb-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
              aria-expanded={showTable}
              aria-controls={showTable ? tableId : undefined}
              onClick={() => setShowTable(v => !v)}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden />
              Show data as table
            </Button>
          </div>
        )}
        {table && showTable ? (
          <ChartDataTable table={table} id={tableId} />
        ) : (
          <div className="flex min-h-0 flex-1 justify-center" {...plotProps}>
            <RechartsPrimitive.ResponsiveContainer>
              {children}
            </RechartsPrimitive.ResponsiveContainer>
          </div>
        )}
      </div>
    </ChartContext.Provider>
  )
})
ChartContainer.displayName = "Chart"

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(
    ([, config]) => config.theme || config.color
  )

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ||
      itemConfig.color
    return color ? `  --color-${key}: ${color};` : null
  })
  .join("\n")}
}
`
          )
          .join("\n"),
      }}
    />
  )
}

const ChartTooltip = RechartsPrimitive.Tooltip

const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
    React.ComponentProps<"div"> & {
      hideLabel?: boolean
      hideIndicator?: boolean
      indicator?: "line" | "dot" | "dashed"
      nameKey?: string
      labelKey?: string
    }
>(
  (
    {
      active,
      payload,
      className,
      indicator = "dot",
      hideLabel = false,
      hideIndicator = false,
      label,
      labelFormatter,
      labelClassName,
      formatter,
      color,
      nameKey,
      labelKey,
    },
    ref
  ) => {
    const { config } = useChart()

    const tooltipLabel = React.useMemo(() => {
      if (hideLabel || !payload?.length) {
        return null
      }

      const [item] = payload
      const key = `${labelKey || item.dataKey || item.name || "value"}`
      const itemConfig = getPayloadConfigFromPayload(config, item, key)
      const value =
        !labelKey && typeof label === "string"
          ? config[label as keyof typeof config]?.label || label
          : itemConfig?.label

      if (labelFormatter) {
        return (
          <div className={cn("font-medium", labelClassName)}>
            {labelFormatter(value, payload)}
          </div>
        )
      }

      if (!value) {
        return null
      }

      return <div className={cn("font-medium", labelClassName)}>{value}</div>
    }, [
      label,
      labelFormatter,
      payload,
      hideLabel,
      labelClassName,
      config,
      labelKey,
    ])

    if (!active || !payload?.length) {
      return null
    }

    const nestLabel = payload.length === 1 && indicator !== "dot"

    return (
      <div
        ref={ref}
        className={cn(
          "grid min-w-[8rem] items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl",
          className
        )}
      >
        {!nestLabel ? tooltipLabel : null}
        <div className="grid gap-1.5">
          {payload.map((item, index) => {
            const key = `${nameKey || item.name || item.dataKey || "value"}`
            const itemConfig = getPayloadConfigFromPayload(config, item, key)
            const indicatorColor = color || item.payload.fill || item.color

            return (
              <div
                key={item.dataKey}
                className={cn(
                  "flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
                  indicator === "dot" && "items-center"
                )}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn(
                            "shrink-0 rounded-[2px] border-[--color-border] bg-[--color-bg]",
                            {
                              "h-2.5 w-2.5": indicator === "dot",
                              "w-1": indicator === "line",
                              "w-0 border-[1.5px] border-dashed bg-transparent":
                                indicator === "dashed",
                              "my-0.5": nestLabel && indicator === "dashed",
                            }
                          )}
                          style={
                            {
                              "--color-bg": indicatorColor,
                              "--color-border": indicatorColor,
                            } as React.CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        "flex flex-1 justify-between leading-none",
                        nestLabel ? "items-end" : "items-center"
                      )}
                    >
                      <div className="grid gap-1.5">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-muted-foreground">
                          {itemConfig?.label || item.name}
                        </span>
                      </div>
                      {item.value !== undefined && item.value !== null && item.value !== '' && (
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {item.value.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }
)
ChartTooltipContent.displayName = "ChartTooltip"

const ChartLegend = RechartsPrimitive.Legend

const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> &
    Pick<RechartsPrimitive.LegendProps, "payload" | "verticalAlign"> & {
      hideIcon?: boolean
      nameKey?: string
    }
>(
  (
    { className, hideIcon = false, payload, verticalAlign = "bottom", nameKey },
    ref
  ) => {
    const { config } = useChart()

    if (!payload?.length) {
      return null
    }

    return (
      <div
        ref={ref}
        className={cn(
          "flex items-center justify-center gap-4",
          verticalAlign === "top" ? "pb-3" : "pt-3",
          className
        )}
      >
        {payload.map((item) => {
          const key = `${nameKey || item.dataKey || "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)
          // Lines drawn dashed get a dashed swatch so the legend matches (WCAG 1.4.1).
          const rawDash = (item as { payload?: { strokeDasharray?: string | number } }).payload?.strokeDasharray
          const dash = rawDash === undefined || rawDash === "" ? undefined : String(rawDash).replace(/,/g, " ")

          return (
            <div
              key={item.value}
              className={cn(
                "flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground"
              )}
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : dash ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 4"
                  className="!h-1 !w-4 shrink-0"
                >
                  <line
                    x1="0"
                    y1="2"
                    x2="16"
                    y2="2"
                    stroke={item.color}
                    strokeWidth="2"
                    strokeDasharray={dash}
                  />
                </svg>
              ) : (
                <div
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{
                    backgroundColor: item.color,
                  }}
                />
              )}
              {itemConfig?.label}
            </div>
          )
        })}
      </div>
    )
  }
)
ChartLegendContent.displayName = "ChartLegend"

// Helper to extract item config from a payload.
function getPayloadConfigFromPayload(
  config: ChartConfig,
  payload: unknown,
  key: string
) {
  if (typeof payload !== "object" || payload === null) {
    return undefined
  }

  const payloadPayload =
    "payload" in payload &&
    typeof payload.payload === "object" &&
    payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (
    key in payload &&
    typeof payload[key as keyof typeof payload] === "string"
  ) {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[
      key as keyof typeof payloadPayload
    ] as string
  }

  return configLabelKey in config
    ? config[configLabelKey]
    : config[key as keyof typeof config]
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
}
