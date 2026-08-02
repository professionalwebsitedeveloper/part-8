const { GraphQLError } = require("graphql");
const jwt = require("jsonwebtoken");
const { Author, Book, User } = require("./models");
const { pubsub } = require("./subscriptions");

const JWT_SECRET = process.env.JWT_SECRET || "secret";
const HARD_CODED_PASSWORD = "secret";
const BOOK_ADDED = "BOOK_ADDED";

const getCurrentUser = (context) => {
  if (context?.currentUser) {
    return context.currentUser;
  }

  const authorization = context?.req?.headers?.authorization;
  if (!authorization) {
    return null;
  }

  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return null;
  }

  try {
    const decodedToken = jwt.verify(token, JWT_SECRET);
    return User.findOne({ username: decodedToken.username });
  } catch {
    return null;
  }
};

const resolvers = {
  Query: {
    bookCount: async () => Book.countDocuments(),
    authorCount: async () => Author.countDocuments(),
    allBooks: async (_root, args) => {
      const filter = {};
      if (args.author) {
        const author = await Author.findOne({ name: args.author });
        if (author) {
          filter.author = author._id;
        }
      }
      if (args.genre) {
        filter.genres = args.genre;
      }
      return Book.find(filter).populate("author");
    },
    allAuthors: async () => {
      const authors = await Author.find({});
      const counts = await Book.aggregate([
        { $group: { _id: "$author", count: { $sum: 1 } } },
      ]);
      const countsByAuthor = new Map(
        counts.map(({ _id, count }) => [String(_id), count]),
      );

      return authors.map((author) => ({
        ...author.toObject(),
        bookCount: countsByAuthor.get(String(author._id)) || 0,
      }));
    },
    me: async (_root, _args, context) => {
      const currentUser = await getCurrentUser(context);
      if (!currentUser) {
        return null;
      }

      return {
        username: currentUser.username,
        favoriteGenre: currentUser.favoriteGenre,
        id: currentUser._id.toString(),
      };
    },
  },
  Author: {
    bookCount: async (root) => Book.countDocuments({ author: root._id }),
    id: (root) => root._id.toString(),
  },
  Book: {
    author: async (root) => {
      const author = await Author.findById(root.author);
      return author
        ? { ...author.toObject(), id: author._id.toString() }
        : null;
    },
    id: (root) => root._id.toString(),
  },
  Mutation: {
    addBook: async (_root, args, context) => {
      const currentUser = await getCurrentUser(context);
      if (!currentUser) {
        throw new GraphQLError("Not authenticated");
      }

      try {
        let author = await Author.findOne({ name: args.author });
        if (!author) {
          author = new Author({ name: args.author });
          await author.save();
        }

        const book = new Book({
          title: args.title,
          published: args.published,
          author: author._id,
          genres: args.genres,
        });

        await book.save();
        const populated = await Book.findById(book._id).populate("author");
        const payload = {
          ...populated.toObject(),
          id: populated._id.toString(),
          author: populated.author
            ? {
                ...populated.author.toObject(),
                id: populated.author._id.toString(),
              }
            : null,
        };

        await pubsub.publish(BOOK_ADDED, { bookAdded: payload });
        return payload;
      } catch (error) {
        throw new GraphQLError(error.message);
      }
    },
    editAuthor: async (_root, args, context) => {
      const currentUser = await getCurrentUser(context);
      if (!currentUser) {
        throw new GraphQLError("Not authenticated");
      }

      const author = await Author.findOne({ name: args.name });
      if (!author) {
        return null;
      }

      author.born = args.setBornTo;
      await author.save();
      return {
        ...author.toObject(),
        id: author._id.toString(),
      };
    },
    createUser: async (_root, args) => {
      try {
        const user = new User({
          username: args.username,
          favoriteGenre: args.favoriteGenre,
          passwordHash: HARD_CODED_PASSWORD,
        });
        await user.save();
        return {
          username: user.username,
          favoriteGenre: user.favoriteGenre,
          id: user._id.toString(),
        };
      } catch (error) {
        throw new GraphQLError(error.message);
      }
    },
    login: async (_root, args) => {
      const user = await User.findOne({ username: args.username });
      if (!user || user.passwordHash !== HARD_CODED_PASSWORD) {
        throw new GraphQLError("Invalid credentials");
      }

      const token = jwt.sign({ username: user.username }, JWT_SECRET);
      return { value: token };
    },
    _resetDatabase: async () => {
      if (process.env.NODE_ENV !== "test") {
        throw new GraphQLError("_resetDatabase is only available in test mode");
      }
      await Author.deleteMany({});
      await Book.deleteMany({});
      await User.deleteMany({});
      return true;
    },
  },
  Subscription: {
    bookAdded: {
      subscribe: (_root, _args, _context) => {
        const channel = pubsub.subscribe(BOOK_ADDED, (_payload) => {});
        return {
          [Symbol.asyncIterator]: async function* () {
            const queue = [];
            const listener = (payload) => queue.push(payload);
            const unsubscribe = pubsub.subscribe(BOOK_ADDED, listener);
            try {
              while (true) {
                if (queue.length > 0) {
                  yield queue.shift();
                } else {
                  await new Promise((resolve) => setTimeout(resolve, 50));
                }
              }
            } finally {
              unsubscribe();
            }
          },
        };
      },
    },
  },
};

module.exports = resolvers;
