import { useQuery } from "@tanstack/react-query";

import { getLearningGames } from "@/api/parent";
import { resolveCatalog } from "@/lib/learningGames";
import { useSession } from "@/state/session";

/** The games this academy can play: the platform catalogue (built-in starter set until it has games), by plan subject. */
export function useLearningCatalog() {
  const { session } = useSession();
  const token = session?.token ?? "";
  const query = useQuery({
    queryKey: ["learning-games", token],
    queryFn: () => getLearningGames(token),
    enabled: !!token,
    staleTime: 5 * 60_000,
  });
  return { ...resolveCatalog(query.data), isLoading: query.isPending && !!token };
}
