import axios from "axios";
import errorHandler from "../helpers/errorHandler";

async function getComments({ slug, limit = 15, offset = 0, signal }) {
  try {
    const { data } = await axios({
      url: `api/articles/${slug}/comments?limit=${limit}&&offset=${offset}`,
      signal,
    });

    return data;
  } catch (error) {
    errorHandler(error);
  }
}

export default getComments;
