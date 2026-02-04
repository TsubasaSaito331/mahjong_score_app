import { QueryResultRow, sql } from '@vercel/postgres';
import { Player, User } from './definitions';
import { unstable_noStore as noStore } from 'next/cache';
const USER_IDS = [
  'ce6e15ea-eb1a-44ef-961e-250f1be24bdc',
  '1a50b5af-bc00-4174-965b-baf619e7a90c',
  '189d0b4c-6718-4f42-83e4-f8640f254f06',
  '9b10273a-a19e-4791-bae9-e00fb2383ddf',
];

const ITEMS_PER_PAGE = 1000;
export async function fetchFilteredPlayers(query: string, currentPage: number) {
  noStore();
  try {
    const players = await sql.query(
      `
      SELECT *
      FROM players
       WHERE deleted = false AND UserId = ANY($1);
      `,
      [USER_IDS],
    );
    const playersWithRank = players.rows.map((player: any) => ({
      ...player,
      rank: parseInt(player.rank),
    }));
    return playersWithRank;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('プレイヤーの取得に失敗しました.');
  }
}

export async function fetchAllPlayers() {
  noStore();
  try {
    const players = await sql.query(
      `
      SELECT *
      FROM players
       WHERE deleted = false AND UserId = ANY($1);
      `,
      [USER_IDS],
    );
    const playersWithRank = players.rows.map((player: any) => ({
      ...player,
      totalscore: 0,
      rawscore: 0,
      games: 0,
      firstnum: 0,
      secondnum: 0,
      thirdnum: 0,
      fourthnum: 0,
      maxscore: -100000,
      rank: 0,
    }));

    return playersWithRank;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('プレイヤーの取得に失敗しました.');
  }
}

export async function getPlayerId(
  query: string,
  userIds: string[],
): Promise<QueryResultRow[]> {
  try {
    const playerId = await sql.query(
      `
      SELECT Id FROM players
      WHERE deleted = false
        AND UserId = ANY($1)
        AND name LIKE $2
      `,
      [userIds, `%${query}%`],
    );
    return playerId.rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('検索に失敗しました.');
  }
}

export async function fetchFilteredGameResults(
  query: string,
  currentPage: number,
  startDate?: string,
  endDate?: string,
  playerIds?: string[],
  limit?: number,
) {
  noStore();
  const itemsPerPage = limit || ITEMS_PER_PAGE;
  const offset = (currentPage - 1) * itemsPerPage;

  try {
    // 基本的な条件
    let sqlQuery = `
        SELECT * FROM games
        WHERE deleted = false AND UserId = ANY($1)
      `;
    let params: any[] = [USER_IDS];
    // 日付期間フィルター
    if (startDate) {
      params.push(startDate);
      sqlQuery += ` AND Date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate + ' 23:59:59');
      sqlQuery += ` AND Date <= $${params.length}`;
    }

    // プレイヤーフィルター
    if (playerIds && playerIds.length > 0) {
      if (playerIds.length === 1) {
        params.push(playerIds[0]);
        sqlQuery += ` AND (EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
      } else {
        // 複数プレイヤーのAND検索
        const playerConditions = playerIds.map((playerId) => {
          params.push(playerId);
          return `(EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
        });
        sqlQuery += ` AND (${playerConditions.join(' AND ')})`;
      }
    } else if (query) {
      // 従来のテキスト検索
      const searchPlayerIds = await getPlayerId(query, USER_IDS);
      if (searchPlayerIds.length > 0) {
        const playerConditions = searchPlayerIds.map((player) => {
          params.push(player.id);
          return `(EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
        });
        sqlQuery += ` AND (${playerConditions.join(' OR ')})`;
      }
    }

    sqlQuery += ` ORDER BY Date DESC LIMIT ${itemsPerPage} OFFSET ${offset}`;

    const gameResults = await sql.query(sqlQuery, params);
    return gameResults.rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('試合結果の取得に失敗しました.');
  }
}

export async function fetchGameResultsPages(
  query: string,
  startDate?: string,
  endDate?: string,
  playerIds?: string[],
) {
  noStore();
  try {
    let sqlQuery = `
        SELECT COUNT(*) FROM games
        WHERE deleted = false AND UserId = ANY($1)
      `;
    let params: any[] = [USER_IDS];

    // 日付期間フィルター
    if (startDate) {
      params.push(startDate);
      sqlQuery += ` AND Date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate + ' 23:59:59');
      sqlQuery += ` AND Date <= $${params.length}`;
    }

    // プレイヤーフィルター
    if (playerIds && playerIds.length > 0) {
      if (playerIds.length === 1) {
        params.push(playerIds[0]);
        sqlQuery += ` AND (EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
      } else {
        // 複数プレイヤーのAND検索
        const playerConditions = playerIds.map((playerId) => {
          params.push(playerId);
          return `(EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
        });
        sqlQuery += ` AND (${playerConditions.join(' AND ')})`;
      }
    } else if (query) {
      // 従来のテキスト検索
      const searchPlayerIds = await getPlayerId(query, USER_IDS);
      if (searchPlayerIds.length > 0) {
        const playerConditions = searchPlayerIds.map((player) => {
          params.push(player.id);
          return `(EastPlayer = $${params.length} OR SouthPlayer = $${params.length} OR WestPlayer = $${params.length} OR NorthPlayer = $${params.length})`;
        });
        sqlQuery += ` AND (${playerConditions.join(' OR ')})`;
      }
    }

    const count = await sql.query(sqlQuery, params);
    const totalPages = Math.ceil(Number(count.rows[0].count) / ITEMS_PER_PAGE);
    return totalPages;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('試合結果ページ数の取得に失敗しました.');
  }
}

export async function fetchPlayersPages(query: string) {
  noStore();
  try {
    const count = await sql.query(
      `
      SELECT COUNT(*)
      FROM players
      WHERE
      WHERE UserId = ANY($1) AND players.name ILIKE $2
      `,
      [USER_IDS, `%${query}%`],
    );
    const totalPages = Math.ceil(Number(count.rows[0].count) / ITEMS_PER_PAGE);
    return totalPages;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('プレイヤーの取得に失敗しました');
  }
}

export async function getUser(userId: string) {
  try {
    const user = await sql`SELECT * FROM users WHERE userId=${userId}`;
    return user.rows[0] as User;
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}
