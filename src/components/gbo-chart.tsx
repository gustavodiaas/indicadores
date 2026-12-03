"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts"
import { Input } from "@/components/ui/input"
import { Pencil } from "lucide-react"
import { useAppStore } from "@/store/useAppStore"

interface Operation {
  id: string
  name: string
  time: number
  unit: "minutes" | "seconds"
}

interface GBOChartProps {
  operations: Operation[]
  timeUnit: "minutes" | "seconds"
  taktTime?: number
  taktTimeUnit?: "minutes" | "seconds" | "hours"
  demandUnit?: string
}

export function GBOChart({ operations, timeUnit, taktTime, taktTimeUnit, demandUnit = "un" }: GBOChartProps) {
  const { state, updateModule } = useAppStore()
  const chartTitle = state.gbo.tituloGrafico || "Gráfico de Balanceamento de Operações (GBO)"
  const [isEditingTitle, setIsEditingTitle] = useState(false)

  const getPtUnit = (u: string) => {
    if (u === "seconds") return "segundos"
    if (u === "minutes") return "minutos"
    if (u === "hours") return "horas"
    return u
  }

  const formatNum = (num: number) => parseFloat(num.toFixed(2))

  const convertToSeconds = (time: number, unit: "minutes" | "seconds"): number => {
    return unit === "minutes" ? time * 60 : time
  }

  const convertFromSeconds = (timeInSeconds: number, targetUnit: "minutes" | "seconds"): number => {
    return targetUnit === "minutes" ? timeInSeconds / 60 : timeInSeconds
  }

  const operationsInSeconds = operations.map((op) => ({
    ...op,
    timeInSeconds: convertToSeconds(op.time, op.unit),
  }))

  const operationsInDisplayUnit = operationsInSeconds.map((op) => ({
    ...op,
    timeInDisplayUnit: convertFromSeconds(op.timeInSeconds, timeUnit),
  }))

  const averageTimeInSeconds =
    operationsInSeconds.reduce((sum, op) => sum + op.timeInSeconds, 0) / operationsInSeconds.length
  const averageTime = convertFromSeconds(averageTimeInSeconds, timeUnit)

  const taktTimeInDisplayUnit = taktTime ? convertFromSeconds(taktTime, timeUnit) : undefined

  const originalTaktValue = taktTime ? (
    taktTimeUnit === "hours" ? taktTime / 3600 :
    taktTimeUnit === "minutes" ? taktTime / 60 :
    taktTime
  ) : undefined;

  const maxOperationTime = Math.max(...operationsInDisplayUnit.map((op) => op.timeInDisplayUnit))
  const maxOperationWithPadding = maxOperationTime * 1.1
  const taktWithPadding = taktTimeInDisplayUnit ? taktTimeInDisplayUnit * 1.1 : 0
  
  const yAxisMax = Math.ceil(Math.max(maxOperationWithPadding, taktWithPadding))

  const chartData = operationsInDisplayUnit.map((operation, index) => {
    const isMaxTime = operation.timeInSeconds === Math.max(...operationsInSeconds.map((op) => op.timeInSeconds))
    const exceedsTakt = taktTime ? operation.timeInSeconds > taktTime : false
    const isBottleneck = isMaxTime || exceedsTakt

    return {
      name: operation.name,
      time: operation.timeInDisplayUnit,
      isBottleneck,
      exceedsTakt,
      index: index + 1,
      originalUnit: operation.unit,
    }
  })

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <p className="font-semibold">{label}</p>
          <p className="text-sm">
            <span className="text-muted-foreground">Tempo: </span>
            <span className="font-semibold" style={{ color: data.isBottleneck ? "#EF4444" : "inherit" }}>
              {formatNum(data.time)} {getPtUnit(timeUnit)}
            </span>
          </p>
          {data.originalUnit !== timeUnit && (
            <p className="text-xs text-muted-foreground">
              Original: {formatNum(operations.find((op) => op.name === data.name)?.time || 0)} {getPtUnit(data.originalUnit)}
            </p>
          )}
          {data.isBottleneck && <p className="text-xs font-medium mt-1" style={{ color: "#EF4444" }}>🔴 Processo Restritivo</p>}
        </div>
      )
    }
    return null
  }

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex items-center justify-between mb-4">
        <div className="w-full">
          <div className="flex items-center gap-2 group cursor-pointer" onClick={() => setIsEditingTitle(true)}>
            {isEditingTitle ? (
              <Input
                autoFocus
                value={chartTitle}
                onChange={(e) => updateModule("gbo", { tituloGrafico: e.target.value })}
                onBlur={() => setIsEditingTitle(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitle(false)}
                className="text-xl font-bold h-8 w-full max-w-md bg-transparent border-primary/30 text-primary"
              />
            ) : (
              <h2 className="text-xl font-bold text-foreground">
                {chartTitle}
                <Pencil className="h-4 w-4 inline-block ml-2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground print:hidden" />
              </h2>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Visualização dos tempos operacionais com destaque para restrições sistêmicas
          </p>
        </div>
      </div>

      <div className="flex items-center gap-6 mb-6 text-sm bg-muted/20 p-3 rounded-lg border border-border/50">
        <span className="text-muted-foreground">
          <strong>Média:</strong> <span className="text-foreground">{formatNum(averageTime)} {getPtUnit(timeUnit)}</span>
        </span>
        {taktTimeInDisplayUnit && (
          <span className="text-muted-foreground">
            <strong>Takt:</strong> <span className="text-foreground">{formatNum(taktTimeInDisplayUnit)} {getPtUnit(timeUnit)}</span>
            {taktTimeUnit !== timeUnit && originalTaktValue && (
              <span className="text-xs opacity-60 ml-2">
                ({formatNum(originalTaktValue)} {getPtUnit(taktTimeUnit || "")}/{demandUnit})
              </span>
            )}
          </span>
        )}
      </div>

      <div className="h-[450px] w-full mt-2 print:h-[50vh]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 35, bottom: 65 }}>
            <CartesianGrid strokeDasharray="3 3" className="opacity-20" vertical={false} />
            <XAxis 
              dataKey="name" 
              angle={-45} 
              textAnchor="end" 
              height={65} 
              interval={0} 
              fontSize={11}
              tickMargin={15}
              tick={{ fill: 'hsl(var(--muted-foreground))' }}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              tickLine={false}
            />
            <YAxis
              label={{ value: `Tempo (${getPtUnit(timeUnit)})`, angle: -90, position: "insideLeft", offset: 15, fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              fontSize={11}
              domain={[0, yAxisMax]}
              tickFormatter={(value) => formatNum(value).toString()}
              tick={{ fill: 'hsl(var(--muted-foreground))' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0, 87, 255, 0.04)', radius: 8 }} />
            <ReferenceLine y={averageTime} stroke="#94A3B8" strokeDasharray="5 5" opacity={0.7} />
            {taktTimeInDisplayUnit && (
          <ReferenceLine y={taktTimeInDisplayUnit} stroke="#3B82F6" strokeDasharray="8 4" strokeWidth={2} opacity={0.95} />
            )}
            <Bar dataKey="time" radius={[6, 6, 0, 0]} isAnimationActive={false} maxBarSize={60}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.isBottleneck ? "#EF4444" : "#1D4ED8"}
                  className="transition-all duration-300 hover:opacity-80"
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-center gap-6 mt-2 text-xs flex-wrap font-medium text-muted-foreground">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-sm bg-[#1D4ED8]"></div>
          <span>Operação Normal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-sm bg-[#EF4444]"></div>
          <span>Processo Restritivo / Excede Takt</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-[#94A3B8] border-dashed"></div>
          <span>Tempo Médio</span>
        </div>
        {taktTimeInDisplayUnit && (
          <div className="flex items-center gap-2">
            <div className="w-4 h-0.5 bg-[#3B82F6] border-t-2 border-dashed"></div>
            <span>Takt Time</span>
          </div>
        )}
      </div>
    </div>
  )
}
