"use client"

import * as React from "react"
import {
  ColumnDef,
  RowData,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
} from "@tanstack/react-table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { EllipsisVertical } from "lucide-react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { NoResultsIllustration } from "@/components/brand/illustrations"
import { Button } from "@/components/ui/button"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- must match the library's declaration
  interface ColumnMeta<TData extends RowData, TValue> {
    /** For the header and every cell, such as "max-md:hidden" to leave a column out on phones. */
    className?: string
  }
}

const NO_RESULTS = { illustration: <NoResultsIllustration />, text: "No results found." }

interface AppTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchKey?: string
  handleView?: (args: TData) => void
  handleEdit?: (args: TData) => void
  handleDelete?: (args: TData) => Promise<unknown>
  handleAccept?: (args: TData) => void
  handleReject?: (args: TData) => void
  /** Hide Edit or Delete on rows where they are not allowed. */
  canEdit?: (args: TData) => boolean
  canDelete?: (args: TData) => boolean
  /** One more menu item, on the rows where `isShown` allows it. */
  extraAction?: { label: string; onClick: (args: TData) => void; isShown: (args: TData) => boolean }
  /** Shown when there are no rows. */
  empty?: { illustration: React.ReactNode; text: string }
}

export function AppTable<TData, TValue>({
  columns,
  data,
  handleView,
  handleEdit,
  handleDelete,
  handleAccept,
  handleReject,
  canEdit,
  canDelete,
  extraAction,
  empty = NO_RESULTS,
}: AppTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [itemToDelete, setItemToDelete] = React.useState<TData | null>(null)

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns: [...columns, {
      accessorKey: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const showEdit = handleEdit && (canEdit?.(row.original) ?? true)
        const showDelete = handleDelete && (canDelete?.(row.original) ?? true)
        const showExtra = extraAction?.isShown(row.original)
        if (!handleView && !showEdit && !showDelete && !showExtra && !handleAccept && !handleReject) return null

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <EllipsisVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuGroup>
                {handleView && <DropdownMenuItem onClick={() => handleView?.(row.original)}>View</DropdownMenuItem>}
                {showEdit && <DropdownMenuItem onClick={() => handleEdit?.(row.original)}>Edit</DropdownMenuItem>}
                {showExtra && <DropdownMenuItem onClick={() => extraAction?.onClick(row.original)}>{extraAction?.label}</DropdownMenuItem>}
                {handleAccept && <DropdownMenuItem onClick={() => handleAccept?.(row.original)}>Accept</DropdownMenuItem>}
                {handleReject && <DropdownMenuItem onClick={() => handleReject?.(row.original)}>Reject</DropdownMenuItem>}
                {showDelete && <DropdownMenuItem
                  onClick={() => {
                    setItemToDelete(row.original)
                    setIsDeleteDialogOpen(true)
                  }}>
                  Delete
                </DropdownMenuItem>}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }],
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: {
      sorting,
    },
  })

  return (
    <div>
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Are you sure you want to delete this item?"
        onConfirm={async () => { if (itemToDelete) await handleDelete?.(itemToDelete) }}
      />
      <div className="rounded-xl border bg-card shadow-glass overflow-hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} className={header.column.columnDef.meta?.className}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={table.getAllColumns().length} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3">
                    {empty.illustration}
                    <p className="font-medium">{empty.text}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end space-x-2 py-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
