import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { fetchFile } from '@/api/hooks'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

/** Files need the bearer token, so they are fetched as blobs instead of plain <img src>. */
export function AuthImage({ fileId, alt }: { fileId: number; alt: string }) {
  const { data: blob, isError } = useQuery({
    queryKey: ['file', fileId],
    queryFn: () => fetchFile(fileId),
    staleTime: Infinity,
  })
  const [url, setUrl] = useState<string>()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!blob) return
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  if (isError) return <p className="text-sm text-destructive">Şəkil yüklənmədi.</p>
  if (!url) return <Skeleton className="h-32 w-48" />

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block overflow-hidden rounded-md border">
        <img src={url} alt={alt} className="h-32 w-48 object-cover" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle>{alt}</DialogTitle>
          <img src={url} alt={alt} className="max-h-[75vh] w-full object-contain" />
        </DialogContent>
      </Dialog>
    </>
  )
}
