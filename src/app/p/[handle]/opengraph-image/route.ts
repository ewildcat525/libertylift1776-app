import render from '../ShareImage'
export const runtime = 'edge'
export function GET(request: Request, {params}: {params: Promise<{handle:string}>}) {
  return render({params,year:new URL(request.url).searchParams.get('year') ?? undefined})
}
