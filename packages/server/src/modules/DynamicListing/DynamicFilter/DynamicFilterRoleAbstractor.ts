import * as moment from 'moment';
import { IFilterRole, IDynamicFilter } from './DynamicFilter.types';
import { Parser } from '@/libs/logic-evaluation/Parser';
import { Lexer } from '@/libs/logic-evaluation/Lexer';
import { DynamicFilterQueryParser } from './DynamicFilterQueryParser';
import { COMPARATOR_TYPE, FIELD_TYPE } from './constants';
import { BaseModel } from '@/models/Model';
import { IModelMetaRelationField } from '@/interfaces/Model';
import { MetableModel } from '../types/DynamicList.types';
import { Knex } from 'knex';
import { raw } from 'objection';
import { parseNumericValue } from './parseNumericValue';

export abstract class DynamicFilterRoleAbstractor implements IDynamicFilter {
  public filterRoles: IFilterRole[] = [];
  public tableName: string;
  public model: MetableModel;
  public responseMeta: { [key: string]: any } = {};
  public relationFields = [];

  /**
   * Sets model the dynamic filter service.
   * @param {IModel} model
   */
  public setModel(model: MetableModel) {
    this.model = model;
    this.tableName = model.tableName;
  }

  /**
   * Transformes filter roles to map by index.
   * @param {IModel} model
   * @param {IFilterRole[]} roles
   * @returns
   */
  protected convertRolesMapByIndex = (model, roles) => {
    const rolesIndexSet = {};

    roles.forEach((role) => {
      rolesIndexSet[role.index] = this.buildRoleQuery(model, role);
    });
    return rolesIndexSet;
  };

  /**
   * Builds database query from stored view roles.
   * @param {Array} roles -
   * @return {Function}
   */
  protected buildFilterRolesQuery = (
    model: typeof BaseModel,
    roles: IFilterRole[],
    logicExpression: string = '',
  ) => {
    const rolesIndexSet = this.convertRolesMapByIndex(model, roles);

    // Lexer for logic expression.
    const lexer = new Lexer(logicExpression);
    const tokens = lexer.getTokens();

    // Parse the logic expression.
    const parser = new Parser(tokens);
    const parsedTree = parser.parse();

    const queryParser = new DynamicFilterQueryParser(parsedTree, rolesIndexSet);

    return queryParser.parse();
  };

  /**
   * Parses the logic expression to base expression.
   * @param {string} logicExpression -
   * @return {string}
   */
  private parseLogicExpression(logicExpression: string): string {
    return logicExpression.replace(/or|OR/g, '||').replace(/and|AND/g, '&&');
  }

  /**
   * Builds filter query for query builder.
   * @param {String} tableName - Table name.
   * @param {Array} roles - Filter roles.
   * @param {String} logicExpression - Logic expression.
   */
  protected buildFilterQuery = (
    model: typeof BaseModel,
    roles: IFilterRole[],
    logicExpression: string,
  ) => {
    const basicExpression = this.parseLogicExpression(logicExpression);

    return (builder) => {
      this.buildFilterRolesQuery(model, roles, basicExpression)(builder);
    };
  };

  /**
   * Retrieve the comparator field column.
   * @param {IModel} model -
   * @param {} -
   */
  protected getFieldComparatorColumn = (field): any => {
    return field.filterExpression
      ? raw(field.filterExpression())
      : `${this.tableName}.${field.column}`;
  };

  /**
   * Detarmines whether the given comparator is a negative one.
   * @param {string} comparator - Filter role comparator.
   * @returns {boolean}
   */
  protected isNegativeComparator = (comparator?: string): boolean => {
    return [
      COMPARATOR_TYPE.IS_NOT,
      COMPARATOR_TYPE.NOT_EQUAL,
      COMPARATOR_TYPE.NOT_EQUALS,
      COMPARATOR_TYPE.NOT_CONTAIN,
      COMPARATOR_TYPE.NOT_CONTAINS,
    ].includes(comparator);
  };

  /**
   * Builds roles queries.
   * @param {IModel} model -
   * @param {Object} role -
   */
  protected buildRoleQuery = (model: MetableModel, role: IFilterRole) => {
    // Roles sent by the client are parsed from JSON, so they can't hold functions.
    if (typeof role.customQuery === 'function') {
      return (builder) => {
        role.customQuery(builder, role.value);
      };
    }
    const field = model.getField(role.fieldKey);

    // Field relation custom query.
    if (typeof field.filterCustomQuery !== 'undefined') {
      return (builder) => {
        // The custom query only describes the positive case, negative
        // comparators are applied by negating the whole custom query.
        if (this.isNegativeComparator(role.comparator)) {
          builder.whereNot((subquery) => {
            field.filterCustomQuery(subquery, role);
          });
        } else {
          field.filterCustomQuery(builder, role);
        }
      };
    }
    if (field.fieldType === FIELD_TYPE.RELATION) {
      return this.relationRoleQueryBuilder(role, field);
    }
    const comparatorColumn = this.getFieldComparatorColumn(field);

    switch (field.fieldType) {
      case FIELD_TYPE.BOOLEAN:
      case FIELD_TYPE.ENUMERATION:
        return this.booleanRoleQueryBuilder(role, comparatorColumn);
      case FIELD_TYPE.NUMBER:
        return this.numberRoleQueryBuilder(role, comparatorColumn);
      case FIELD_TYPE.DATE:
        return this.dateQueryBuilder(role, comparatorColumn);
      case FIELD_TYPE.TEXT:
      default:
        return this.textRoleQueryBuilder(role, comparatorColumn);
    }
  };

  /**
   * Relation field query builder. Compares the label of the related record, e.g.
   * the vendor name, and its key for the equal comparators.
   * Uses a subquery rather than a join to not conflict with the sort joins.
   * @param {IFilterRole} role
   * @param {any} field
   * @returns {Function}
   */
  protected relationRoleQueryBuilder = (role: IFilterRole, field: any) => {
    const { modelClass, join } = this.model.relationMappings[
      field.relationKey
    ] as any;
    const table = modelClass.tableName;
    const isKeyId = field.relationEntityKey === 'id';
    const labelColumn = modelClass.getField(
      field.relationEntityLabel,
      'column',
    );
    const keyColumn = isKeyId
      ? 'id'
      : modelClass.getField(field.relationEntityKey, 'column');

    const isEqualComparator = ![
      COMPARATOR_TYPE.CONTAIN,
      COMPARATOR_TYPE.CONTAINS,
      COMPARATOR_TYPE.NOT_CONTAIN,
      COMPARATOR_TYPE.NOT_CONTAINS,
      COMPARATOR_TYPE.STARTS_WITH,
      COMPARATOR_TYPE.START_WITH,
      COMPARATOR_TYPE.ENDS_WITH,
      COMPARATOR_TYPE.END_WITH,
    ].includes(role.comparator);

    // Text ids would be casted by MySQL, e.g. "12 Main Store" to 12.
    const isKeyComparable =
      isEqualComparator &&
      keyColumn &&
      (!isKeyId || /^\d+$/.test(String(role.value)));

    const isNegative = this.isNegativeComparator(role.comparator);
    const positiveComparator = !isNegative
      ? role.comparator
      : isEqualComparator
        ? COMPARATOR_TYPE.EQUAL
        : COMPARATOR_TYPE.CONTAIN;

    const relatedQuery = (query) => {
      query
        .select(join.to)
        .from(table)
        .where((q) => {
          this.textRoleQueryBuilder(
            { ...role, comparator: positiveComparator },
            `${table}.${labelColumn}`,
          )(q);

          if (isKeyComparable) {
            q.orWhere(`${table}.${keyColumn}`, role.value);
          }
        });
    };
    return (builder) => {
      if (isNegative) {
        builder.where((q) => {
          q.whereNotIn(join.from, relatedQuery).orWhereNull(join.from);
        });
      } else {
        builder.whereIn(join.from, relatedQuery);
      }
    };
  };

  /**
   * Boolean column query builder.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn
   * @returns
   */
  protected booleanRoleQueryBuilder = (
    role: IFilterRole,
    comparatorColumn: string,
  ) => {
    switch (role.comparator) {
      case COMPARATOR_TYPE.EQUALS:
      case COMPARATOR_TYPE.EQUAL:
      case COMPARATOR_TYPE.IS:
      default:
        return (builder) => {
          builder.where(comparatorColumn, '=', role.value);
        };
      case COMPARATOR_TYPE.NOT_EQUAL:
      case COMPARATOR_TYPE.NOT_EQUALS:
      case COMPARATOR_TYPE.IS_NOT:
        return (builder) => {
          builder.where(comparatorColumn, '<>', role.value);
        };
    }
  };

  /**
   * Numeric column query builder.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn
   * @returns
   */
  protected numberRoleQueryBuilder = (
    role: IFilterRole,
    comparatorColumn: string,
  ) => {
    const value = parseNumericValue(role.value);

    // Non-numeric values can't match any number.
    if (value === null) {
      return (builder) => {
        builder.whereRaw('1 = 0');
      };
    }
    switch (role.comparator) {
      case COMPARATOR_TYPE.EQUALS:
      case COMPARATOR_TYPE.EQUAL:
      default:
        return (builder) => {
          builder.where(comparatorColumn, '=', value);
        };
      case COMPARATOR_TYPE.NOT_EQUAL:
      case COMPARATOR_TYPE.NOT_EQUALS:
        return (builder) => {
          builder.whereNot(comparatorColumn, value);
        };
      case COMPARATOR_TYPE.BIGGER_THAN:
      case COMPARATOR_TYPE.BIGGER:
        return (builder) => {
          builder.where(comparatorColumn, '>', value);
        };
      case COMPARATOR_TYPE.BIGGER_OR_EQUAL:
      case COMPARATOR_TYPE.BIGGER_OR_EQUALS:
        return (builder) => {
          builder.where(comparatorColumn, '>=', value);
        };
      case COMPARATOR_TYPE.SMALLER_THAN:
      case COMPARATOR_TYPE.SMALLER:
        return (builder) => {
          builder.where(comparatorColumn, '<', value);
        };
      case COMPARATOR_TYPE.SMALLER_OR_EQUAL:
      case COMPARATOR_TYPE.SMALLER_OR_EQUALS:
        return (builder) => {
          builder.where(comparatorColumn, '<=', value);
        };
    }
  };

  /**
   * Text column query builder.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn
   * @returns {Function}
   */
  protected textRoleQueryBuilder = (
    role: IFilterRole,
    comparatorColumn: string,
  ) => {
    switch (role.comparator) {
      case COMPARATOR_TYPE.EQUAL:
      case COMPARATOR_TYPE.EQUALS:
      case COMPARATOR_TYPE.IS:
      default:
        return (builder) => {
          builder.where(comparatorColumn, role.value);
        };
      case COMPARATOR_TYPE.NOT_EQUALS:
      case COMPARATOR_TYPE.NOT_EQUAL:
      case COMPARATOR_TYPE.IS_NOT:
        return (builder) => {
          // Empty columns don't hold the value as well.
          builder.where((q) => {
            q.whereNot(comparatorColumn, role.value).orWhereNull(
              comparatorColumn,
            );
          });
        };
      case COMPARATOR_TYPE.CONTAIN:
      case COMPARATOR_TYPE.CONTAINS:
        return (builder) => {
          builder.where(comparatorColumn, 'LIKE', `%${role.value}%`);
        };
      case COMPARATOR_TYPE.NOT_CONTAIN:
      case COMPARATOR_TYPE.NOT_CONTAINS:
        return (builder) => {
          // Empty columns don't hold the value as well.
          builder.where((q) => {
            q.whereNot(comparatorColumn, 'LIKE', `%${role.value}%`).orWhereNull(
              comparatorColumn,
            );
          });
        };
      case COMPARATOR_TYPE.STARTS_WITH:
      case COMPARATOR_TYPE.START_WITH:
        return (builder) => {
          builder.where(comparatorColumn, 'LIKE', `${role.value}%`);
        };
      case COMPARATOR_TYPE.ENDS_WITH:
      case COMPARATOR_TYPE.END_WITH:
        return (builder) => {
          builder.where(comparatorColumn, 'LIKE', `%${role.value}`);
        };
    }
  };

  /**
   * Date column query builder.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn
   * @returns {Function}
   */
  protected dateQueryBuilder = (
    role: IFilterRole,
    comparatorColumn: string,
  ) => {
    switch (role.comparator) {
      case COMPARATOR_TYPE.AFTER:
      case COMPARATOR_TYPE.BEFORE:
        return (builder) => {
          this.dateQueryAfterBeforeComparator(role, comparatorColumn, builder);
        };
      case COMPARATOR_TYPE.IN:
        return (builder) => {
          this.dateQueryInComparator(role, comparatorColumn, builder);
        };
    }
  };

  /**
   * Date query 'IN' comparator type.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn
   * @param builder
   */
  protected dateQueryInComparator = (
    role: IFilterRole,
    comparatorColumn: string,
    builder,
  ) => {
    const hasTimeFormat = moment(
      role.value,
      'YYYY-MM-DD HH:mm',
      true,
    ).isValid();
    const dateFormat = 'YYYY-MM-DD HH:mm:ss';

    if (hasTimeFormat) {
      const targetDateTime = moment(role.value).format(dateFormat);
      builder.where(comparatorColumn, '=', targetDateTime);
    } else {
      const startDate = moment(role.value).startOf('day');
      const endDate = moment(role.value).endOf('day');

      builder.where(comparatorColumn, '>=', startDate.format(dateFormat));
      builder.where(comparatorColumn, '<=', endDate.format(dateFormat));
    }
  };

  /**
   * Date query after/before comparator type.
   * @param {IFilterRole} role
   * @param {string} comparatorColumn - Column.
   * @param builder
   */
  protected dateQueryAfterBeforeComparator = (
    role: IFilterRole,
    comparatorColumn: string,
    builder,
  ) => {
    const comparator = role.comparator === COMPARATOR_TYPE.BEFORE ? '<' : '>';
    const hasTimeFormat = moment(
      role.value,
      'YYYY-MM-DD HH:mm',
      true,
    ).isValid();
    const targetDate = moment(role.value);
    const dateFormat = 'YYYY-MM-DD HH:mm:ss';

    if (!hasTimeFormat) {
      if (role.comparator === COMPARATOR_TYPE.BEFORE) {
        targetDate.startOf('day');
      } else {
        targetDate.endOf('day');
      }
    }
    const comparatorValue = targetDate.format(dateFormat);
    builder.where(comparatorColumn, comparator, comparatorValue);
  };

  /**
   * Registers relation field if the given field was relation type and not registered.
   * @param {string} fieldKey - Field key.
   */
  protected setRelationIfRelationField = (fieldKey: string): void => {
    const field = this.model.getField(fieldKey);
    const isAlreadyRegistered = this.relationFields.some(
      (field) => field === fieldKey,
    );
    if (
      !isAlreadyRegistered &&
      field &&
      field.fieldType === FIELD_TYPE.RELATION
    ) {
      this.relationFields.push((field as IModelMetaRelationField).relationKey);
    }
  };

  /**
   * Retrieve the model.
   */
  getModel() {
    return this.model;
  }

  /**
   * On initialize the registered dynamic filter.
   */
  onInitialize() {}

  /**
   * Builds the query.
   */
  buildQuery(): (builder: Knex.QueryBuilder) => void {
    throw new Error('Method not implemented.');
  }

  /**
   * Retrieves the response meta.
   */
  getResponseMeta(): Record<string, any> {
    return this.responseMeta;
  }
}
