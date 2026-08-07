interface LiveRegionProps {
  message: string;
}

/** FR-31, NFR-10: 상태 변화를 스크린리더에 안내하는 공용 라이브 리전. */
export function LiveRegion({ message }: LiveRegionProps) {
  return (
    <div aria-live="assertive" role="status" className="sr-only">
      {message}
    </div>
  );
}
